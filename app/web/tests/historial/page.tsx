import Link from "next/link";
import { LANDINGS } from "@/lib/web/catalog";
import { nameOf } from "@/lib/web/range";
import { itemsDeHistorial } from "@/lib/web/resultados";
import { fmtProb, signedPct } from "@/lib/web/stats";
import { guardarResultado } from "../actions";

export const dynamic = "force-dynamic";
const n = (x: number) => x.toLocaleString("es-AR");

export default async function Historial({ searchParams }: { searchParams: { landing?: string; error?: string } }) {
  const landing = LANDINGS.some((l) => l.slug === searchParams.landing) ? searchParams.landing : undefined;
  const items = await itemsDeHistorial(landing);
  const ganoNueva = items.filter((i) => i.resultado.decision === "nueva").length;
  const promedio = items.length ? Math.round(items.reduce((s, i) => s + i.resultado.dias, 0) / items.length) : 0;
  const sinGuardar = items.filter((i) => !i.guardado).length;
  const csvHref = `/web/tests/historial/export${landing ? `?landing=${landing}` : ""}`;

  return (
    <>
      <div className="head">
        <div>
          <h1>Historial de tests</h1>
          <p>Todos los tests terminados, con el resultado que quedó guardado al cerrarlos. Sirve para acordarte qué se probó, qué ganó y cuánto mejoró.</p>
        </div>
        <div className="actions">
          <Link href="/web/tests" className="btn">Volver a los tests</Link>
          <a href={csvHref} className="btn primary">Descargar CSV</a>
        </div>
      </div>

      {searchParams.error && <p className="err">{searchParams.error}</p>}

      <div className="chips" style={{ marginBottom: 16 }}>
        <Link href="/web/tests/historial" className={`chip ${!landing ? "on" : ""}`}>Todas las landings</Link>
        {LANDINGS.map((l) => <Link key={l.slug} href={`/web/tests/historial?landing=${l.slug}`} className={`chip ${landing === l.slug ? "on" : ""}`}>{l.name}</Link>)}
      </div>

      <div className="kpis">
        <div className="kpi card"><div className="lbl">Tests terminados</div><div className="val">{items.length}</div></div>
        <div className="kpi card"><div className="lbl">Se eligió la versión nueva</div><div className="val">{ganoNueva}</div><div className="sub">{items.length - ganoNueva} veces se dejó la original</div></div>
        <div className="kpi card"><div className="lbl">Duración promedio</div><div className="val">{promedio} {promedio === 1 ? "día" : "días"}</div></div>
      </div>

      {sinGuardar > 0 && <p className="muted small">{sinGuardar === 1 ? "1 test no tiene" : `${sinGuardar} tests no tienen`} el resultado guardado: se muestra recalculado con los eventos de hoy. Entrá al test y tocá “Guardar el resultado final ahora”.</p>}

      <div className="card">
        <div className="tablewrap">
          <table>
            <thead><tr><th>Test</th><th>Landing</th><th>Qué se probó</th><th>Meta</th><th className="num">Días</th><th className="num">Visitantes</th><th>Decisión</th><th className="num">Diferencia (B)</th><th className="num">Probabilidad</th><th>Terminó</th><th>Resultado</th></tr></thead>
            <tbody>
              {items.map(({ exp, resultado: r, guardado }) => {
                const b = r.filas.find((f) => !f.esOriginal);
                return (
                  <tr key={exp.id}>
                    <td><Link href={`/web/tests/${exp.id}`}><b>{exp.name}</b></Link></td>
                    <td>{nameOf(exp.landing)}</td>
                    <td>{r.lugar}</td>
                    <td>{r.meta}</td>
                    <td className="num">{r.dias}</td>
                    <td className="num">{n(r.totalVisitantes)}</td>
                    <td>{r.decision === "nueva" ? "Versión nueva (B)" : "Original"}</td>
                    <td className="num">{b ? signedPct(b.diferencia) : "—"}</td>
                    <td className="num">{b ? fmtProb(b.probabilidad) : "—"}</td>
                    <td className="muted">{exp.ended_at ? new Date(exp.ended_at).toLocaleDateString("es-AR") : "—"}</td>
                    <td>
                      {guardado ? <span className="muted small">Guardado</span> : (
                        <form action={guardarResultado}><input type="hidden" name="id" value={exp.id} /><input type="hidden" name="volver" value="historial" /><button className="btn small">Guardar ahora</button></form>
                      )}
                    </td>
                  </tr>
                );
              })}
              {items.length === 0 && <tr><td colSpan={11} className="muted">Todavía no terminaste ningún test{landing ? " en esta landing" : ""}. Cuando termines uno, su resultado queda acá.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="muted small" style={{ marginTop: 10 }}>El CSV trae una fila por versión de cada test, con visitantes, conversión, diferencia y probabilidad.</p>
      </div>
    </>
  );
}
