import { headers } from "next/headers";
import { readSession } from "@/lib/access";
import { PageHeader } from "../../components/PageChrome";
import WebSubnav from "../../components/WebSubnav";
import WebEventosEnVivo from "../../components/WebEventosEnVivo";
import { PAGINAS_WEB } from "@/lib/web/catalog";

export const dynamic = "force-dynamic";

export default function EventosPage() {
  const session = readSession(headers());
  return (
    <>
      <PageHeader title="Pulso Ignite — Web" sub="Eventos en vivo · lo último que hizo la gente en las páginas" session={session} current="web" />
      <WebSubnav current="/web/eventos" />
      <main style={{ padding: "20px 28px" }}>
        <WebEventosEnVivo paginas={PAGINAS_WEB.map((p) => ({ slug: p.slug, name: p.name }))} />
      </main>
    </>
  );
}
