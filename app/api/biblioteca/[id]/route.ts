import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { documentoPorId } from "@/lib/biblioteca";

/**
 * GET /api/biblioteca/<id>: abre un documento de la Biblioteca. Pide sesión de Pulso (el middleware lo exige: ver requiredAccess).
 * El id se busca en la lista de lib/biblioteca.ts: nunca se arma una ruta de archivo con lo que manda el navegador.
 */
export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const doc = documentoPorId(params.id);
  if (!doc) return NextResponse.json({ error: "No existe ese documento." }, { status: 404 });
  try {
    const bytes = await readFile(join(process.cwd(), "biblioteca", doc.archivo));
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${doc.id}.pdf"`,
        "Cache-Control": "private, max-age=300",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch {
    return NextResponse.json({ error: "No pudimos leer el archivo." }, { status: 500 });
  }
}
