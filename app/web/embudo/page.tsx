import { Suspense } from "react";
import Filters from "@/app/components/web-tests/Filters";
import { LANDINGS } from "@/lib/web/catalog";
import { formFunnel, funnel } from "@/lib/web/metrics";
import { landingOptions, parse, type Params } from "@/lib/web/range";
import { fetchEvents } from "@/lib/web/store";
import { separarRobots } from "@/lib/web/robots";
import WebRobotsNota from "@/app/components/WebRobotsNota";
import { pct } from "@/lib/web/stats";

export const dynamic = "force-dynamic";

export default async function Embudo({ searchParams }: { searchParams: Params }) {
  const { days, from, to, landing, incluirRobots } = parse(searchParams);
  const todos = await fetchEvents({ from, to, landing });
  const { limpios, robots } = separarRobots(todos);
  const events = incluirRobots ? todos : limpios;
  const list = landing ? LANDINGS.filter((l) => l.slug === landing) : LANDINGS;

  return (
    <>
      <div className="head">
        <div>
          <h1>Embudo de la página</h1>
          <p>Cuánta gente avanza paso a paso en los últimos {days} días: entra, baja hasta la mitad de la página y toca un botón. Es el recorrido dentro de la página; el recorrido de una persona hasta ser miembro está en el CRM.</p>
        </div>
        <Suspense><Filters landings={landingOptions} /></Suspense>
      </div>

      <WebRobotsNota robots={robots} incluidos={incluirRobots} params={searchParams} />

      <div className="grid2">
        {list.map((l) => {
          const propios = events.filter((e) => e.client === l.slug);
          const form = formFunnel(propios);
          const barras = (steps: { label: string; n: number }[]) => {
            const top = steps[0].n || 1;
            return steps.map((s, i) => (
              <div className="step" key={s.label}>
                <div className="row"><span>{s.label}</span><span><b>{s.n.toLocaleString("es-AR")}</b> <span className="muted">· {pct(s.n / top, 0)}{i > 0 && steps[i - 1].n ? ` (${pct(s.n / steps[i - 1].n, 0)} del paso anterior)` : ""}</span></span></div>
                <div className="bar"><i style={{ width: `${Math.min(100, (s.n / top) * 100)}%` }} /></div>
              </div>
            ));
          };
          return (
            <div className="card funnel" key={l.slug}>
              <h2>{l.name}</h2>
              <p className="muted small">De cada 100 que entran, cuántos llegan a cada paso.</p>
              {barras(funnel(propios))}
              {form.length > 0 && (
                <>
                  <h3>Formulario</h3>
                  <p className="muted small">De cada 100 que lo ven, cuántos avanzan. Se mide desde el 30/12.</p>
                  {barras(form)}
                </>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
