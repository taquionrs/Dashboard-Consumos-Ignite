import { PageHeader } from "./PageChrome";
import type { Session } from "@/lib/access";
import { CATEGORIAS, visiblesDe, type Documento } from "@/lib/biblioteca";

const fechaCorta = (iso: string) => iso.split("-").reverse().join("/");

function Ficha({ doc }: { doc: Documento }) {
  return (
    <a className="biblio-ficha" href={`/api/biblioteca/${doc.id}`} target="_blank" rel="noopener noreferrer">
      <span className="biblio-titulo">{doc.titulo}</span>
      <span className="biblio-desc">{doc.descripcion}</span>
      <span className="biblio-meta">
        {doc.version} · {fechaCorta(doc.fecha)} · PDF
      </span>
    </a>
  );
}

/** Biblioteca: los documentos de Pulso por categoría. La ve cualquier persona con acceso a Pulso (lib/access.ts: «any»). */
export default function BibliotecaView({ session }: { session: Session }) {
  return (
    <div className="wrap">
      <PageHeader title="Pulso Ignite — Biblioteca" sub={`${CATEGORIAS.flatMap((c) => visiblesDe(c.key)).length} documentos para usar y entender Pulso`} session={session} current="biblioteca" />
      {CATEGORIAS.map((c) => (
        <section key={c.key} className="biblio-cat">
          <h2>{c.titulo}</h2>
          <p className="hint">{c.detalle}</p>
          <div className="biblio-grid">
            {visiblesDe(c.key).map((d) => (
              <Ficha key={d.id} doc={d} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
