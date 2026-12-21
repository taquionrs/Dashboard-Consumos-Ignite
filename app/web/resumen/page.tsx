import { Suspense } from "react";
import Filters from "@/app/components/web-tests/Filters";
import BarChart from "@/app/components/web-tests/BarChart";
import { LANDINGS, goalLabel } from "@/lib/web/catalog";
import { byDay, byTarget, summary } from "@/lib/web/metrics";
import { landingOptions, nameOf, parse, type Params } from "@/lib/web/range";
import { etiquetaEvento } from "@/lib/web/etiquetas";
import { fetchEvents } from "@/lib/web/store";
import { separarRobots } from "@/lib/web/robots";
import WebRobotsNota from "@/app/components/WebRobotsNota";
import { pct } from "@/lib/web/stats";

const n = (x: number) => x.toLocaleString("es-AR");

export const dynamic = "force-dynamic";

export default async function Resumen({ searchParams }: { searchParams: Params }) {
  const { days, from, to, landing, incluirRobots } = parse(searchParams);
  const todos = await fetchEvents({ from, to });
  const { limpios, robots } = separarRobots(todos);
  const events = incluirRobots ? todos : limpios;
  const mine = landing ? events.filter((e) => e.client === landing) : events;
  const s = summary(mine);

  return (
    <>
      <div className="head">
        <div>
          <h1>Resumen web</h1>
          <p>Cómo les va a {landing ? nameOf(landing) : "todas las páginas"} en los últimos {days} días.</p>
        </div>
        <Suspense><Filters landings={landingOptions} /></Suspense>
      </div>

      <WebRobotsNota robots={robots} incluidos={incluirRobots} params={searchParams} />

      <div className="kpis">
        <div className="card kpi"><div className="lbl">Visitantes</div><div className="val">{n(s.visitors)}</div><div className="sub">{n(s.pageviews)} visitas en total</div></div>
        <div className="card kpi"><div className="lbl">Tocaron algún botón</div><div className="val">{n(s.clickVisitors)}</div><div className="sub">{n(s.clicks)} clics en total</div></div>
        <div className="card kpi"><div className="lbl">Conversión</div><div className="val">{pct(s.conversion)}</div><div className="sub">visitantes que tocaron un botón</div></div>
        <div className="card kpi"><div className="lbl">Llegan a la mitad</div><div className="val">{pct(s.scroll50)}</div><div className="sub">y {pct(s.scroll100)} llega hasta el final</div></div>
        <div className="card kpi"><div className="lbl">Formularios enviados</div><div className="val">{n(mine.filter((e) => e.event === "form_submit").length)}</div><div className="sub">altas y anotaciones desde la página (el detalle por persona está en el CRM)</div></div>
        <div className="card kpi"><div className="lbl">Desde el celular</div><div className="val">{pct(s.mobileShare, 0)}</div><div className="sub">de las visitas</div></div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <h2>Visitantes y clics por día</h2>
        <p className="muted small">Cada barra es un día. La verde son los clics sobre botones.</p>
        <BarChart data={byDay(mine, from, to)} />
      </div>

      {!landing && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h2>Comparación entre páginas</h2>
          <p className="muted small">Misma ventana de {days} días.</p>
          <div className="tablewrap">
            <table>
              <thead><tr><th>Landing</th><th className="num">Visitantes</th><th className="num">Clics</th><th className="num">Conversión</th><th className="num">Llegan a la mitad</th></tr></thead>
              <tbody>
                {LANDINGS.map((l) => {
                  const x = summary(events.filter((e) => e.client === l.slug));
                  return (
                    <tr key={l.slug}>
                      <td><a href={`/web/resumen?landing=${l.slug}&range=${days}`}><b>{l.name}</b></a></td>
                      <td className="num">{n(x.visitors)}</td><td className="num">{n(x.clicks)}</td>
                      <td className="num">{pct(x.conversion)}</td><td className="num">{pct(x.scroll50)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card">
        <h2>Qué tocan</h2>
        <p className="muted small">Clics por botón o destino{landing ? "" : ", sumando todas las páginas"}.</p>
        <div className="tablewrap">
          <table>
            <thead><tr><th>Destino</th>{!landing && <th>Landing</th>}<th>Tipo</th><th className="num">Clics</th><th className="num">Personas</th></tr></thead>
            <tbody>
              {(landing ? byTarget(mine) : LANDINGS.flatMap((l) => byTarget(events.filter((e) => e.client === l.slug)).map((r) => ({ ...r, landing: l.slug })))
                .sort((a, b) => b.clicks - a.clicks).slice(0, 12)).map((r: any, i) => (
                <tr key={i}>
                  <td><b>{r.target === "video" ? "Un video de YouTube" : r.target}</b></td>
                  {!landing && <td>{nameOf(r.landing)}</td>}
                  <td className="muted">{etiquetaEvento(r.event)}</td>
                  <td className="num">{n(r.clicks)}</td><td className="num" title={r.people === 0 ? "Estos clics no traían la identificación del visitante (por ejemplo, un navegador que bloquea cookies)." : undefined}>{r.people === 0 ? <span className="muted">sin identificar</span> : n(r.people)}</td>
                </tr>
              ))}
              {mine.length === 0 && <tr><td colSpan={5} className="muted">Todavía no hay datos en este período.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
