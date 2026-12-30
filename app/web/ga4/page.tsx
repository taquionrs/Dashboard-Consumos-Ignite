import { Suspense } from "react";
import Filters from "@/app/components/web-tests/Filters";
import { landingBySlug, LANDINGS } from "@/lib/web/catalog";
import { landingOptions, nameOf, parse, type Params } from "@/lib/web/range";
import { etiquetaEvento } from "@/lib/web/etiquetas";
import { fetchEvents } from "@/lib/web/store";
import { separarRobots } from "@/lib/web/robots";
import { EQUIVALENCIAS_GA4 } from "@/lib/web/equivalenciasGa4";
import { clarityUrl, ga4Resumen, type EstadoGa4 } from "@/lib/web/ga4";
import WebRobotsNota from "@/app/components/WebRobotsNota";

const n = (x: number) => x.toLocaleString("es-AR");
const seg = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`);

export const dynamic = "force-dynamic";

const hostDe = (url: string) => new URL(url).hostname;

function Estado({ g }: { g: EstadoGa4 }) {
  if (g.estado === "sin_configurar") return <span className="pill warning"><span className="dot" />GA4 sin conexión: todavía no se cargaron las credenciales</span>;
  if (g.estado === "error") return <span className="pill warning" title={g.mensaje}><span className="dot" />GA4 no respondió: {g.mensaje}</span>;
  return <span className="pill good"><span className="dot" />GA4 conectado · último dato: {g.datos.ultimoDato ?? "sin datos todavía"}</span>;
}

export default async function Ga4({ searchParams }: { searchParams: Params }) {
  const { days, from, to, landing, incluirRobots } = parse(searchParams);
  const pagina = landing ? landingBySlug(landing) : undefined;
  const todos = await fetchEvents({ from, to });
  const { limpios, robots } = separarRobots(todos);
  const events = incluirRobots ? todos : limpios;

  // GA4 se lee por dominio: sin landing elegida se muestra el estado de cada una y no el detalle.
  const ga = pagina ? await ga4Resumen(hostDe(pagina.url), days, incluirRobots, pagina.slug) : null;
  // De a una: GA4 admite pocas consultas simultáneas por propiedad y, pidiendo todas juntas, alguna daba error 429.
  let todas: { l: (typeof LANDINGS)[number]; g: EstadoGa4 }[] | null = null;
  if (!pagina) {
    todas = [];
    for (const l of LANDINGS) todas.push({ l, g: await ga4Resumen(hostDe(l.url), days, incluirRobots, l.slug) });
  }
  const mine = pagina ? events.filter((e) => e.client === pagina.slug) : [];
  const propios = (ev: string) => mine.filter((e) => e.event === ev).length;

  return (
    <>
      <div className="head">
        <div>
          <h1>GA4 y Clarity</h1>
          <p>{pagina ? `${pagina.name}: nuestros números contra los de GA4, en los últimos ${days} días.` : "Estado de cada conexión. Elegí una página para comparar."}</p>
        </div>
        <Suspense><Filters landings={landingOptions} /></Suspense>
      </div>

      <WebRobotsNota robots={robots} incluidos={incluirRobots} params={searchParams} />

      {todas && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h2>Estado de las conexiones</h2>
          <div className="tablewrap">
            <table>
              <thead><tr><th>Página</th><th>GA4</th><th>Clarity</th></tr></thead>
              <tbody>
                {todas.map(({ l, g }) => {
                  const c = clarityUrl(l.slug);
                  return (
                    <tr key={l.slug}>
                      <td><a href={`/web/ga4?landing=${l.slug}&range=${days}`}><b>{l.name}</b></a></td>
                      <td><Estado g={g} /></td>
                      <td>{c ? <a href={c} target="_blank" rel="noreferrer">Ver grabaciones</a> : <span className="muted small">sin enlace cargado</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pagina && ga && (
        <>
          <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 14, flexWrap: "wrap" }}>
            <Estado g={ga} />
            {clarityUrl(pagina.slug) ? <a className="btn" href={clarityUrl(pagina.slug)!} target="_blank" rel="noreferrer">Ver grabaciones (Clarity)</a> : <span className="muted small">Clarity: falta cargar el enlace de esta página.</span>}
          </div>

          {ga.estado === "ok" && (
            <div className="kpis">
              <div className="card kpi"><div className="lbl">Usuarios (GA4)</div><div className="val">{n(ga.datos.usuarios)}</div><div className="sub">{n(ga.datos.usuariosNuevos)} nuevos</div></div>
              <div className="card kpi"><div className="lbl">Sesiones (GA4)</div><div className="val">{n(ga.datos.sesiones)}</div><div className="sub">visitas con la página abierta</div></div>
              <div className="card kpi"><div className="lbl">Tiempo medio</div><div className="val">{seg(ga.datos.tiempoMedio)}</div><div className="sub">por usuario, con la página abierta</div></div>
            </div>
          )}

          <div className="card" style={{ marginBottom: 20 }}>
            <h2>Nuestros números contra GA4</h2>
            <p className="muted small">Solo los eventos que significan lo mismo en los dos lados. No van a coincidir: GA4 depende del consentimiento y de los bloqueadores, y nosotros ya sacamos los robots. Se muestran los dos y la diferencia, sin forzarlos.</p>
            <div className="tablewrap">
              <table>
                <thead><tr><th>Qué pasó</th><th className="num">Nuestra base</th><th className="num">GA4</th><th className="num">Diferencia</th><th>Por qué</th></tr></thead>
                <tbody>
                  {EQUIVALENCIAS_GA4.map((q) => {
                    const nuestro = propios(q.propio);
                    const g = ga.estado === "ok" ? (ga.datos.eventos[q.ga4] ?? 0) : null;
                    return (
                      <tr key={q.propio}>
                        <td title={`${q.propio} ↔ ${q.ga4}`}>{etiquetaEvento(q.propio)}</td>
                        <td className="num">{n(nuestro)}</td>
                        <td className="num">{g === null ? <span className="muted">—</span> : n(g)}</td>
                        <td className="num">{g === null ? <span className="muted">—</span> : `${g - nuestro > 0 ? "+" : ""}${n(g - nuestro)}`}</td>
                        <td className="muted small">{q.nota ?? ""}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {ga.estado === "ok" && ga.datos.canales.length > 0 && (
            <div className="card" style={{ marginBottom: 20 }}>
              <h2>De dónde llegan (GA4)</h2>
              <div className="tablewrap">
                <table>
                  <thead><tr><th>Canal</th><th className="num">Sesiones</th></tr></thead>
                  <tbody>{ga.datos.canales.map((c) => <tr key={c.canal}><td>{c.canal}</td><td className="num">{n(c.sesiones)}</td></tr>)}</tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
      <p className="muted small">Página: {pagina ? nameOf(pagina.slug) : "todas"}. GA4 se lee en la propiedad de cada cliente, por el dominio de la landing; los datos se guardan 10 minutos.</p>
    </>
  );
}
