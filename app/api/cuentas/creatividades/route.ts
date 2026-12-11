import { respuestaCreatividades } from "@/lib/creatividadesRoute";

export const dynamic = "force-dynamic";
export const maxDuration = 90; // ver WINDSOR_TIMEOUT_MS en lib/windsorFetch.ts

export async function GET(request: Request) {
  return respuestaCreatividades(request);
}
