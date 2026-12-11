import { NextResponse } from "next/server";
import { readSession } from "@/lib/auth";
import { CompartirError, crearLink, desactivarLink, linksDe, todosLosLinks } from "@/lib/compartir";
import { tokenValido, validarAlcance, type TipoAlcance } from "@/lib/compartirCore";
import { clientePorId } from "@/lib/clientesComunidades";

export const dynamic = "force-dynamic";

/**
 * Links para compartir con un cliente (ver lib/compartirCore.ts). Los maneja quien tiene la página Cuentas (como el resto de Cuentas).
 *
 *   GET    ?tipo=cliente|cuenta&id=…                 → links activos de ese alcance
 *   GET    ?todos=1                                  → registro: todos los links activos, de todos los clientes
 *   POST   { tipo, id, etiqueta? }                   → crea un link nuevo (hasta 5 activos por alcance)
 *   DELETE ?token=…                                  → desactiva un link (deja de abrir al instante)
 *
 * La lista completa solo la ve quien tiene la página Cuentas (el mismo permiso que crea y desactiva).
 */

const NO_STORE = { "Cache-Control": "no-store" };
const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: NO_STORE });

function forbidden(request: Request) {
  return readSession(request.headers).pages.includes("cuentas") ? null : fail(403, "Esta pantalla es para quien tiene la página Cuentas.");
}

function alcanceDe(tipo: unknown, id: unknown) {
  if ((tipo !== "cliente" && tipo !== "cuenta") || typeof id !== "string") return { ok: false as const, error: "Falta indicar para qué cliente o cuenta es el link." };
  return validarAlcance({ tipo: tipo as TipoAlcance, id: id.trim() });
}

function mensaje(err: any) {
  return err instanceof CompartirError ? fail(err.status, err.message) : fail(502, String(err?.message || err).slice(0, 300));
}

export async function GET(request: Request) {
  const denied = forbidden(request);
  if (denied) return denied;
  const sp = new URL(request.url).searchParams;
  if (sp.get("todos") === "1") {
    try {
      return NextResponse.json({ links: await todosLosLinks() }, { headers: NO_STORE });
    } catch (err) {
      return mensaje(err);
    }
  }
  const a = alcanceDe(sp.get("tipo"), sp.get("id"));
  if (!a.ok) return fail(400, a.error);
  try {
    return NextResponse.json({ links: await linksDe(a.alcance) }, { headers: NO_STORE });
  } catch (err) {
    return mensaje(err);
  }
}

export async function POST(request: Request) {
  const denied = forbidden(request);
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  const a = alcanceDe(body?.tipo, body?.id);
  if (!a.ok) return fail(400, a.error);
  const etiqueta = a.alcance.tipo === "cliente" ? clientePorId(a.alcance.id)!.nombre : typeof body?.etiqueta === "string" ? body.etiqueta : "";
  if (!etiqueta.trim()) return fail(400, "Falta el nombre que va a ver el cliente.");
  try {
    const link = await crearLink(a.alcance, etiqueta, readSession(request.headers).email);
    return NextResponse.json({ link }, { status: 201, headers: NO_STORE });
  } catch (err) {
    return mensaje(err);
  }
}

export async function DELETE(request: Request) {
  const denied = forbidden(request);
  if (denied) return denied;
  const token = new URL(request.url).searchParams.get("token");
  if (!tokenValido(token)) return fail(400, "Link inválido.");
  try {
    const ok = await desactivarLink(token);
    return ok ? NextResponse.json({ ok: true }, { headers: NO_STORE }) : fail(404, "Ese link ya no existe.");
  } catch (err) {
    return mensaje(err);
  }
}
