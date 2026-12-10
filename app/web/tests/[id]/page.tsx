import Link from "next/link";
import { notFound } from "next/navigation";
import { goalLabel, landingBySlug, previewUrl, slotOf } from "@/lib/web/catalog";
import CompararVersiones from "@/app/components/web-tests/CompararVersiones";
import { experimentResults, verdict } from "@/lib/web/metrics";
import { nameOf, STATUS_LABEL } from "@/lib/web/range";
import { fetchEvents, getExperiment } from "@/lib/web/store";
import { fmtPoints, fmtProb, pct, signedPct } from "@/lib/web/stats";
import { cambiarEstado, eliminarBorrador, guardarResultado } from "../actions";
import Cuenta from "@/app/components/web-tests/Cuenta";

const n = (x: number) => x.toLocaleString("es-AR");

/** El tiempo que falta, en lenguaje simple. */
function etaText(e: ReturnType<typeof experimentResults>["eta"]): string {
  switch (e.state) {
    case "done": return "Ya se llegó a las visitas recomendadas: podés decidir con lo que muestran los resultados.";
    case "ended": return "El test terminó.";
    case "paused": return "El test está pausado: el tiempo estimado se calcula cuando se reanude.";
    case "early": return "Todavía es muy pronto para estimar cuánto falta. Hacen falta al menos un día y unas 30 visitas por versión.";
    case "stalled": return "No están entrando visitas al test. Revisá que la landing esté publicada y conectada.";
    case "estimate": {
      const date = e.date.toLocaleDateString("es-AR", { day: "numeric", month: "long" });
      return `A este ritmo (unas ${Math.max(1, Math.round(e.perDay))} visitas por día en la versión con menos tráfico), faltan unos ${e.days} ${e.days === 1 ? "día" : "días"}: hacia el ${date}.`;
    }
  }
}

export default async function Test({ params, searchParams }: { params: { id: string }; searchParams: { error?: string } }) {
  const exp = await getExperiment(params.id);
  if (!exp) notFound();
  const slot = slotOf(exp.landing, exp.slot);
  const from = new Date(exp.started_at ?? exp.created_at);
  const events = exp.started_at ? await fetchEvents({ from, to: exp.ended_at ? new Date(exp.ended_at) : undefined, landing: exp.landing, experiment: exp.key }) : [];
  const res = experimentResults(exp, events);
  const v = verdict(exp, res);
  const label = (val: string) => (slot?.type === "choice" ? slot.options?.find((o) => o.value === val)?.label ?? val : val);
  const days = exp.started_at ? Math.max(1, Math.round(((exp.ended_at ? new Date(exp.ended_at).getTime() : Date.now()) - from.getTime()) / 86400000)) : 0;

  const StatusBtn = ({ to, text, cls = "btn", winner }: { to: string; text: string; cls?: string; winner?: string }) => (
    <form action={cambiarEstado}>
      <input type="hidden" name="id" value={exp.id} /><input type="hidden" name="status" value={to} />
      {winner && <input type="hidden" name="winner" value={winner} />}
      <button className={cls}>{text}</button>
    </form>
  );

  return (
    <>
      <div className="head">
        <div>
          <h1>{exp.name} <span className={`badge ${exp.status}`} style={{ verticalAlign: "middle", marginLeft: 6 }}>{STATUS_LABEL[exp.status]}</span></h1>
          <p>{nameOf(exp.landing)} · Se prueba: <b>{slot?.label ?? exp.slot}</b> · Meta: <b>{goalLabel(exp.landing, exp.goal_event, exp.goal_target)}</b>{exp.started_at ? ` · ${days} ${days === 1 ? "día" : "días"} de test` : ""}</p>
          {exp.hypothesis && <p>“{exp.hypothesis}”</p>}
        </div>
        <Link href="/web/tests" className="btn">Volver</Link>
      </div>

      {searchParams.error && <p className="err">{searchParams.error}</p>}

      <div className="card" style={{ marginBottom: 20, display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
        <div>
          <p className="muted small" style={{ margin: "0 0 4px" }}>{exp.status === "running" ? "Tiempo que le queda al test" : "Duración del test"}</p>
          <Cuenta grande status={exp.status} endsAt={exp.ends_at} pausedAt={exp.paused_at} endedAt={exp.ended_at} durationDays={exp.duration_days} />
        </div>
        {exp.status === "running" && exp.ends_at && new Date(exp.ends_at).getTime() <= Date.now() && (
          <p className="muted small" style={{ margin: 0, flex: 1, minWidth: 240 }}>Se cumplió el tiempo elegido. El test sigue repartiendo a la gente hasta que lo termines: mirá los resultados y decidí.</p>
        )}
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <h2>Versiones</h2>
        <p className="muted small">Cada visitante ve siempre la misma versión mientras el test esté en curso.</p>
        <div className="variants">
          {exp.variants.map((x, i) => (
            <div key={x.name} className={`variant ${i === 0 ? "control" : ""}`}>
              <b>{x.name}</b>{i === 0 ? "Original" : "Nueva"} · {x.weight} % de la gente
              <q>{label(x.value)}</q>
            </div>
          ))}
        </div>
        <div className="actions" style={{ marginTop: 16 }}>
          {exp.status === "draft" && <><StatusBtn to="running" text="Iniciar test" cls="btn good" /><form action={eliminarBorrador}><input type="hidden" name="id" value={exp.id} /><button className="btn danger">Eliminar borrador</button></form></>}
          {exp.status === "running" && <><StatusBtn to="paused" text="Pausar" /><StatusBtn to="ended" text="Terminar y quedarme con la original" /><StatusBtn to="ended" winner="B" text="Terminar y quedarme con la B" cls="btn primary" /></>}
          {exp.status === "paused" && <><StatusBtn to="running" text="Reanudar" cls="btn good" /><StatusBtn to="ended" text="Terminar y quedarme con la original" /><StatusBtn to="ended" winner="B" text="Terminar y quedarme con la B" cls="btn primary" /></>}
          {exp.status === "ended" && <span className="muted">Terminado{exp.winner ? `: se eligió ${exp.winner === "A" ? "la original" : "la B"}` : ""}. Para dejar la versión elegida de forma fija, editá el texto en el código de la landing.</span>}
        </div>
        {exp.status === "running" && <p className="muted small" style={{ marginTop: 10 }}>Los cambios se aplican en la landing en menos de un minuto.</p>}
      </div>

      {landingBySlug(exp.landing) && (
        <div className="card" style={{ marginBottom: 20 }}>
          <h2>Las versiones, lado a lado</h2>
          <p className="muted small">Mirá las dos landings con el scroll sincronizado: bajás en una y la otra te acompaña. Lo que cambia entre versiones queda marcado con un recuadro rosa.</p>
          <CompararVersiones url={previewUrl(landingBySlug(exp.landing)!.url, "preview")} slot={exp.slot} versions={exp.variants.map((x, i) => ({ name: x.name, label: `${x.name} · ${i === 0 ? "Original" : "Nueva"}`, value: x.value }))} />
        </div>
      )}

      {exp.status === "ended" && exp.started_at && (
        exp.resultado ? (
          <div className="card" style={{ marginBottom: 20 }}>
            <h2>Resultado final guardado</h2>
            <p className="muted small">Quedó guardado el {new Date(exp.resultado.guardado_en).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" })}, al terminar el test. No cambia aunque pase el tiempo. Decisión: <b>{exp.resultado.decision === "nueva" ? "se eligió la versión nueva (B)" : "se eligió la original"}</b> · {exp.resultado.dias} {exp.resultado.dias === 1 ? "día" : "días"} · {n(exp.resultado.totalVisitantes)} visitantes en total.</p>
            <p className="small">{exp.resultado.veredicto}</p>
            <div className="tablewrap">
              <table>
                <thead><tr><th>Versión</th><th className="num">Visitantes</th><th className="num">Lo lograron</th><th className="num">Conversión</th><th className="num">Diferencia</th><th className="num">Probabilidad de ser mejor</th></tr></thead>
                <tbody>
                  {exp.resultado.filas.map((r) => (
                    <tr key={r.name}>
                      <td><b>{r.name}</b> <span className="muted">{r.esOriginal ? "original" : "nueva"}</span></td>
                      <td className="num">{n(r.visitantes)}</td><td className="num">{n(r.lograron)}</td>
                      <td className="num"><b>{pct(r.conversion)}</b></td>
                      <td className="num">{r.esOriginal ? "—" : signedPct(r.diferencia)}</td>
                      <td className="num">{r.esOriginal ? "—" : fmtProb(r.probabilidad)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p style={{ marginTop: 12 }}><Link href="/web/tests/historial" className="btn">Ver el historial de tests</Link></p>
          </div>
        ) : (
          <div className="card" style={{ marginBottom: 20 }}>
            <h2>Este test no tiene el resultado guardado</h2>
            <p className="muted small">Terminó antes de que existiera el guardado automático. Los números de abajo se calculan con los eventos que hay hoy. Guardalos para que el historial y el CSV no dependan de eso.</p>
            <form action={guardarResultado}><input type="hidden" name="id" value={exp.id} /><button className="btn primary">Guardar el resultado final ahora</button></form>
          </div>
        )
      )}

      {exp.started_at && (
        <>
          <div className={`verdict ${v.tone}`}>{v.text}</div>

          <div className="card" style={{ marginBottom: 20 }}>
            <h2>Resultados</h2>
            <p className="muted small">Se compara cuántos visitantes de cada versión lograron la meta. La probabilidad de ser mejor dice qué tan probable es que la versión nueva rinda más que la original (90 % o más es una buena señal; 95 % o más, casi seguro). La pérdida muestra cuánta conversión perderías, en promedio, si la elegís y te equivocás.</p>
            <div className="tablewrap">
              <table>
                <thead><tr><th>Versión</th><th className="num">Visitantes</th><th className="num">Lo lograron</th><th className="num">Conversión</th><th className="num">Diferencia con la original</th><th className="num">Probabilidad de ser mejor</th><th className="num">Pérdida si te equivocás</th></tr></thead>
                <tbody>
                  {res.rows.map((r) => (
                    <tr key={r.name}>
                      <td><b>{r.name}</b> <span className="muted">{r.isControl ? "original" : "nueva"}</span>{exp.winner === r.name ? " 🏆" : ""}</td>
                      <td className="num">{n(r.visitors)}</td><td className="num">{n(r.conversions)}</td>
                      <td className="num"><b>{pct(r.rate)}</b></td>
                      <td className="num">{r.isControl ? "—" : signedPct(r.lift)}</td>
                      <td className="num"><b>{r.isControl ? "—" : fmtProb(r.prob)}</b></td>
                      <td className="num">{r.isControl ? "—" : fmtPoints(r.loss)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h2>¿Ya hay visitas suficientes?</h2>
            <p className="muted small">Para detectar una mejora de 20 % con 95 % de confianza hacen falta unos <b>{n(res.needed)}</b> visitantes por versión. Con menos, solo se notan diferencias muy grandes.</p>
            <div className="bar"><i style={{ width: `${res.progress * 100}%` }} /></div>
            <p className="small" style={{ marginTop: 8 }}>Hay {n(res.minVisitors)} de {n(res.needed)} en la versión con menos visitas ({pct(res.progress, 0)}).</p>
            <p className="eta">{etaText(res.eta)}</p>
          </div>
        </>
      )}
      {!exp.started_at && <div className="card"><p className="muted">Cuando inicies el test van a aparecer acá los resultados.</p></div>}
    </>
  );
}
