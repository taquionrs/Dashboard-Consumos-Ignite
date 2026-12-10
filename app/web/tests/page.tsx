import Link from "next/link";
import { goalLabel } from "@/lib/web/catalog";
import { nameOf, STATUS_LABEL } from "@/lib/web/range";
import { listExperiments } from "@/lib/web/store";
import Cuenta from "@/app/components/web-tests/Cuenta";


export default async function Tests() {
  const list = await listExperiments();
  return (
    <>
      <div className="head">
        <div>
          <h1>Tests A/B</h1>
          <p>Probá dos versiones de un texto o de un detalle de la landing y mirá cuál funciona mejor. Cada visitante ve siempre la misma versión.</p>
        </div>
        <div className="actions"><Link href="/web/tests/historial" className="btn">Historial y reportes</Link><Link href="/web/tests/nuevo" className="btn primary">Nuevo test</Link></div>
      </div>

      <div className="card">
        <div className="tablewrap">
          <table>
            <thead><tr><th>Test</th><th>Landing</th><th>Qué se quiere mejorar</th><th>Estado</th><th>Cuenta regresiva</th><th>Desde</th></tr></thead>
            <tbody>
              {list.map((e) => (
                <tr key={e.id}>
                  <td><Link href={`/web/tests/${e.id}`}><b>{e.name}</b></Link></td>
                  <td>{nameOf(e.landing)}</td>
                  <td>{goalLabel(e.landing, e.goal_event, e.goal_target)}</td>
                  <td><span className={`badge ${e.status}`}>{STATUS_LABEL[e.status]}</span>{e.winner ? <span className="muted small"> · ganó {e.winner === "A" ? "la original" : `la ${e.winner}`}</span> : null}</td>
                  <td><Cuenta status={e.status} endsAt={e.ends_at} pausedAt={e.paused_at} endedAt={e.ended_at} durationDays={e.duration_days} /></td>
                  <td className="muted">{e.started_at ? new Date(e.started_at).toLocaleDateString("es-AR") : "—"}</td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan={6} className="muted">Todavía no hay tests. Creá el primero con “Nuevo test”.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
