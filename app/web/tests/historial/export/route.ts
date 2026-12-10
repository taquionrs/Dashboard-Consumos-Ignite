import { NextRequest } from "next/server";
import { landingBySlug } from "@/lib/web/catalog";
import { csvHistorial } from "@/lib/web/resultado";
import { itemsDeHistorial } from "@/lib/web/resultados";

// CSV del historial de tests (se protege con el mismo ingreso que todo el panel: ver middleware.ts).
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("landing") || "";
  const landing = landingBySlug(raw) ? raw : undefined;
  const items = await itemsDeHistorial(landing);
  const csv = csvHistorial(items, (slug) => landingBySlug(slug)?.name ?? slug);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="historial-de-tests-${landing ?? "todas"}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
