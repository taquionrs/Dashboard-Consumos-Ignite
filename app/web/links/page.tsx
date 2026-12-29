import { headers } from "next/headers";
import { readSession } from "@/lib/access";
import { PageHeader } from "../../components/PageChrome";
import WebSubnav from "../../components/WebSubnav";
import WebLinkTool from "../../components/WebLinkTool";
import { PAGINAS_WEB } from "@/lib/web/catalog";
import { listUtm } from "@/lib/web/store";
import type { UtmLink } from "@/lib/web/types";

export const dynamic = "force-dynamic";

export default async function LinksPage() {
  const session = readSession(headers());
  let rows: UtmLink[] = [];
  let error = "";
  try {
    rows = await listUtm();
  } catch (e) {
    error = e instanceof Error ? e.message : "No se pudo leer el registro.";
  }
  return (
    <>
      <PageHeader title="Pulso Ignite — Web" sub="Generador de links · armá links con UTMs y guardalos en el registro" session={session} current="web" />
      <WebSubnav current="/web/links" />
      <main style={{ padding: "20px 28px" }}>
        {error ? (
          <div className="card"><h2>No se pudo cargar el registro</h2><p className="card-sub">{error}</p></div>
        ) : (
          <div className="web-links">
            <WebLinkTool landings={PAGINAS_WEB.map((l) => ({ slug: l.slug, name: l.name, url: l.url, urlsAnteriores: l.urlsAnteriores }))} rows={rows} />
          </div>
        )}
      </main>
    </>
  );
}
