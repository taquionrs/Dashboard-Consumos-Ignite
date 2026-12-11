import { NextResponse } from "next/server";
import { hasWindsorCredentials } from "@/lib/windsor";
import { parseRangeParams } from "@/lib/rangeParam";
import { buscarLink } from "@/lib/compartir";
import { cuentaCompartible, paraElCliente, periodoValido } from "@/lib/compartirCore";
import { clientePorId } from "@/lib/clientesComunidades";
import { filtrarCreatividades } from "@/lib/creatividades";
import { cargarCreatividades } from "@/lib/creatividadesRoute";

export const dynamic = "force-dynamic";
export const maxDuration = 90; // ver WINDSOR_TIMEOUT_MS en lib/windsorFetch.ts

/**
 * Creatividades de Meta para un cliente, SIN login: se abre con el link que se le dio (/compartido/<código>). Es la única ruta de datos
 * abierta al público (ver isPublicShare en lib/access.ts y middleware.ts), así que es estricta:
 *
 * - El código decide el alcance (un cliente o una cuenta). El navegador NO puede pedir otro cliente, otra cuenta ni fechas libres:
 *   solo `?periodo=month|lastmonth|28d`.
 * - Un código que no existe o fue desactivado responde 404, igual que uno mal escrito (no se distingue).
 * - Solo sale lo que muestra la tabla: sin identificadores ni nombres de cuenta, y sin detalles de errores internos.
 */

const H = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
const NO_ENCONTRADO = () => NextResponse.json({ error: "Este link no existe o ya no está activo." }, { status: 404, headers: H });

export async function GET(request: Request, { params }: { params: { token: string } }) {
  let link;
  try {
    link = await buscarLink(params.token);
  } catch {
    return NextResponse.json({ error: "No se pudo abrir el link en este momento. Probá de nuevo en unos minutos." }, { status: 503, headers: H });
  }
  if (!link) return NO_ENCONTRADO();
  // Se vuelve a comprobar en cada pedido: si cambió la configuración (el cliente ya no existe, o la cuenta pasó a tener campañas de varios
  // clientes), el link deja de abrir en vez de mostrar de más.
  const cliente = link.tipo === "cliente" ? clientePorId(link.id) : null;
  if (link.tipo === "cliente" && !cliente) return NO_ENCONTRADO();
  if (link.tipo === "cuenta" && !cuentaCompartible(link.id)) return NO_ENCONTRADO();

  const periodo = new URL(request.url).searchParams.get("periodo") ?? "month";
  if (!periodoValido(periodo)) return NextResponse.json({ error: "Período no disponible." }, { status: 400, headers: H });
  const parsed = parseRangeParams(new URLSearchParams({ range: periodo }));
  if ("error" in parsed) return NextResponse.json({ error: "Período no disponible." }, { status: 400, headers: H });

  if (!hasWindsorCredentials()) return NextResponse.json({ error: "Los datos todavía no están disponibles." }, { status: 503, headers: H });

  try {
    const { items } = await cargarCreatividades(parsed);
    const filtradas = filtrarCreatividades(items, cliente ? { cliente } : { cuenta: link.id });
    return NextResponse.json({ etiqueta: link.etiqueta, periodo, desde: parsed.range.dateFrom, hasta: parsed.range.dateTo, items: paraElCliente(filtradas) }, { headers: H });
  } catch {
    return NextResponse.json({ error: "No se pudieron cargar los datos. Probá de nuevo en unos minutos." }, { status: 502, headers: H });
  }
}
