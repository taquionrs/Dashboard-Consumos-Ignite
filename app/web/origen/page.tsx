import { headers } from "next/headers";
import { readSession } from "@/lib/access";
import { PageHeader } from "../../components/PageChrome";
import WebSubnav from "../../components/WebSubnav";
import { PAGINAS_WEB, nombreDePagina } from "@/lib/web/catalog";
import { byCountry, bySource } from "@/lib/web/metrics";
import { pct } from "@/lib/web/stats";
import { parseWebParams, type WebParams } from "@/lib/web/range";
import { fetchEventos } from "@/lib/web/store";
import { separarRobots } from "@/lib/web/robots";
import WebRobotsNota from "../../components/WebRobotsNota";

export const dynamic = "force-dynamic";

export default async function OrigenPage({ searchParams }: { searchParams: WebParams }) {
  const session = readSession(headers());
  const { days, from, to, landing, incluirRobots } = parseWebParams(searchParams);
  let robots = 0;
  let error = "";
  let rows: ReturnType<typeof bySource> = [];
  let countries: ReturnType<typeof byCountry> = [];
  try {
    const todos = await fetchEventos({ from, to, landing });
    const sep = separarRobots(todos);
    robots = sep.robots;
    const events = incluirRobots ? todos : sep.limpios;
    rows = bySource(events);
    countries = byCountry(events);
  } catch (e) {
    error = e instanceof Error ? e.message : "No se pudieron leer los datos.";
  }

  return (
    <>
      <PageHeader title="Pulso Ignite — Web" sub={`Origen del tráfico · ${landing ? nombreDePagina(landing) : "todas las páginas"} · últimos ${days} días`} session={session} current="web" />
      <WebSubnav current="/web/origen" />
      <main style={{ padding: "20px 28px" }}>
        <form method="get" style={{ display: "flex", gap: 10, marginBottom: 18, flexWrap: "wrap" }}>
          <select name="landing" defaultValue={landing ?? ""} aria-label="Página">
            <option value="">Todas las páginas</option>
            {PAGINAS_WEB.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select>
          <select name="range" defaultValue={String(days)} aria-label="Período">
            <option value="7">Últimos 7 días</option>
            <option value="30">Últimos 30 días</option>
            <option value="90">Últimos 90 días</option>
          </select>
          {incluirRobots && <input type="hidden" name="robots" value="1" />}
          <button className="btn primary" type="submit">Ver</button>
        </form>

        {error && <div className="card"><h2>No se pudieron cargar los datos</h2><p className="card-sub">{error}</p></div>}

        {!error && <WebRobotsNota robots={robots} incluidos={incluirRobots} params={searchParams} />}

        {!error && (
          <>
            <div className="card">
              <div className="card-head"><h2>Fuente, medio y campaña</h2></div>
              <p className="card-sub">“Directo / sin etiqueta” son visitas cuyo link no traía etiquetas <code>utm_</code>: conviene etiquetar los links de bio y de anuncios.</p>
              <table className="datatable">
                <thead><tr><th>Fuente</th><th>Medio</th><th>Campaña</th><th className="num">Visitantes</th><th className="num">Tocaron un botón</th><th className="num">Conversión</th></tr></thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}><td><b>{r.source}</b></td><td>{r.medium}</td><td>{r.campaign}</td><td className="num">{r.visitors}</td><td className="num">{r.clickers}</td><td className="num">{pct(r.conversion)}</td></tr>
                  ))}
                  {rows.length === 0 && <tr><td colSpan={6} className="card-sub">Todavía no hay datos en este período ({days} días).</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="card">
              <div className="card-head"><h2>Países</h2></div>
              <p className="card-sub">Visitantes por país (los 8 principales).</p>
              <table className="datatable">
                <thead><tr><th>País</th><th className="num">Visitantes</th></tr></thead>
                <tbody>{countries.map((c) => <tr key={c.country}><td>{c.country}</td><td className="num">{c.visitors}</td></tr>)}</tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </>
  );
}
