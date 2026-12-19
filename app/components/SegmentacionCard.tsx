"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchJson } from "@/lib/clientFetch";
import { ErrorPanel, LoadingPanel } from "./StatusUI";
import type { ConjuntoSegmentado } from "@/lib/segmentacion";
import { armarFilas, calcularEjecucion, ESTADO_EJECUCION_LABEL, primerosConjuntos, proyectadoDelPeriodo, type Ejecucion, type PresupuestoMeta } from "@/lib/segmentacionPresupuesto";

/**
 * Cuentas: segmentación configurada en Meta, un renglón por conjunto de anuncios (ruta /api/cuentas/segmentacion).
 * Es información INTERNA: esta tarjeta no se usa en la vista del link compartido con clientes (CompartidoView) y la ruta no existe bajo /api/compartido.
 */

const ARS = (n: number) => n.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
const clean = (err: any) => String(err?.message || err).replace(/^HTTP \d+ — /, "");
const POR_PAGINA = 15;
const MAX_ITEMS = 6;
const PILL: Record<Ejecucion["estado"], string> = { "en-ritmo": "good", "sobre-ritmo": "warning", "bajo-ritmo": "critical", excedido: "critical" };
const PCT = (n: number) => `${Math.round(n)}%`;

type Periodo = { today: number; daysInPeriod: number };

/** Las 4 celdas de proyectado vs. ejecutado: proyectado, % consumido, ritmo y remanente. */
function CeldasEjecucion({ presupuesto, gasto, periodo }: { presupuesto?: PresupuestoMeta; gasto: number; periodo: Periodo }) {
  if (!presupuesto) {
    return (
      <td colSpan={4} style={{ color: "var(--text-muted)" }}>
        Meta no informó un presupuesto para este conjunto ni para su campaña.
      </td>
    );
  }
  const proyectado = proyectadoDelPeriodo(presupuesto, periodo.daysInPeriod);
  const e = calcularEjecucion(proyectado, gasto, periodo.today, periodo.daysInPeriod);
  if (!e) return <td colSpan={4} style={{ color: "var(--text-muted)" }}>—</td>;
  return (
    <>
      <td className="num">
        {ARS(e.proyectado)}
        <div style={{ color: "var(--text-muted)", fontSize: 11.5 }} title={presupuesto.tipo === "diario" ? `${ARS(presupuesto.monto)} por día × ${periodo.daysInPeriod} días del período` : "Presupuesto total configurado en Meta (no se prorratea por período)"}>
          {presupuesto.tipo === "diario" ? `${ARS(presupuesto.monto)}/día` : "total"}
        </div>
      </td>
      <td className="num">{PCT(e.consumidoPct)}</td>
      <td>
        <span className={"pill " + PILL[e.estado]}>
          <span className="dot" /> {ESTADO_EJECUCION_LABEL[e.estado]}
        </span>
        <div style={{ color: "var(--text-muted)", fontSize: 11.5 }}>ideal {PCT(e.idealPct)}</div>
      </td>
      <td className="num" style={e.remanente < 0 ? { color: "var(--delta-bad-text)" } : undefined}>{ARS(e.remanente)}</td>
    </>
  );
}

function Lista({ items }: { items: string[] }) {
  if (items.length === 0) return <span style={{ color: "var(--text-muted)" }}>—</span>;
  const vistos = items.slice(0, MAX_ITEMS);
  const resto = items.length - vistos.length;
  return (
    <span title={items.join(", ")}>
      {vistos.join(", ")}
      {resto > 0 ? ` y ${resto} más` : ""}
    </span>
  );
}

export default function SegmentacionCard({ rangeQs, cuenta, cliente }: { rangeQs: string; cuenta?: string | null; cliente?: string | null }) {
  const [items, setItems] = useState<ConjuntoSegmentado[] | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [periodo, setPeriodo] = useState<Periodo>({ today: 1, daysInPeriod: 1 });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [soloActivos, setSoloActivos] = useState(true);
  const [verTodos, setVerTodos] = useState(false);

  const url = useMemo(() => {
    const q = new URLSearchParams(rangeQs);
    if (cliente) q.set("cliente", cliente);
    else if (cuenta) q.set("cuenta", cuenta);
    return `/api/cuentas/segmentacion?${q}`;
  }, [rangeQs, cuenta, cliente]);

  const cargar = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchJson<{ items: ConjuntoSegmentado[]; periodo?: Periodo; warnings?: string[] }>(url)
      .then((d) => {
        setItems(d.items);
        if (d.periodo) setPeriodo(d.periodo);
        setAvisos(d.warnings ?? []);
      })
      .catch((e) => setError(clean(e)))
      .finally(() => setLoading(false));
  }, [url]);
  useEffect(cargar, [cargar]);

  const hayEstado = !!items?.some((c) => c.activo !== undefined);
  const filtrar = soloActivos && hayEstado;
  const lista = useMemo(() => (filtrar ? (items ?? []).filter((c) => c.activo) : (items ?? [])), [items, filtrar]);
  const filas = useMemo(() => armarFilas(lista, items ?? []), [lista, items]);
  const visibles = verTodos ? filas : primerosConjuntos(filas, POR_PAGINA);

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Segmentación: Meta</h2>
          <div className="card-sub">
            Lo que está configurado en Meta para cada conjunto de anuncios: a quién se le muestra y dónde, y su presupuesto proyectado contra lo ejecutado (si la campaña tiene presupuesto propio, se muestra una vez por campaña; si no, el de cada conjunto). Solo conjuntos con gasto en el período. <b>Es información interna: no se ve en el link que se comparte con clientes.</b>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
          <button className="toggle-chip" aria-pressed={soloActivos} onClick={() => setSoloActivos((v) => !v)} title="Muestra solo los conjuntos con anuncios activos, los que están entregando ahora">
            <span className="toggle-track">
              <span className="toggle-knob" />
            </span>
            Solo con actividad
          </button>
          <button className="btn" disabled={loading} onClick={cargar}>
            {loading ? "Consultando…" : "Actualizar"}
          </button>
        </div>
      </div>

      {loading && !items && <LoadingPanel what="la segmentación de Meta" />}
      {error && <ErrorPanel what="la segmentación de Meta" detail={error} onRetry={cargar} />}
      {avisos.map((w, i) => (
        <div key={i} className="mock-note">
          <span className="tq-arrow" style={{ color: "var(--status-warning)" }}>↘</span> <span>{w}</span>
        </div>
      ))}

      {items && lista.length === 0 && !error && (
        <div style={{ color: "var(--text-muted)", fontSize: 12.5 }}>
          {filtrar && items.length > 0 ? "Ningún conjunto activo con gasto en este período. Apagá «Solo con actividad» para ver también los que ya no entregan." : "Ningún conjunto de anuncios con gasto en este período."}
        </div>
      )}

      {items && lista.length > 0 && (
        <>
          <div className="table-scroll-x">
            <table className="datatable">
              <thead>
                <tr>
                  <th>Conjunto de anuncios</th>
                  <th>Edad</th>
                  <th>Género</th>
                  <th>Ubicaciones</th>
                  <th>Intereses y comportamientos</th>
                  <th>Audiencias</th>
                  <th>Dónde se muestra</th>
                  <th className="num">Gasto (ejecutado)</th>
                  <th className="num">Proyectado</th>
                  <th className="num">Consumido</th>
                  <th>Ritmo</th>
                  <th className="num">Remanente</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((f) => {
                  if (f.tipo === "campana") {
                    return (
                      <tr key={f.clave} style={{ background: "var(--bg-subtle, rgba(127,127,127,.08))" }}>
                        <td colSpan={7}>
                          <div style={{ fontWeight: 700 }}>Campaña: {f.campaignName}</div>
                          <div style={{ color: "var(--text-muted)", fontSize: 11.5 }}>Presupuesto de campaña: se reparte entre sus {f.conjuntos} {f.conjuntos === 1 ? "conjunto" : "conjuntos"}</div>
                        </td>
                        <td className="num">{ARS(f.gasto)}</td>
                        <CeldasEjecucion presupuesto={f.presupuesto} gasto={f.gasto} periodo={periodo} />
                      </tr>
                    );
                  }
                  const c = f.c;
                  const s = c.segmentacion;
                  return (
                    <tr key={f.clave}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{c.adsetName}</div>
                        <div style={{ color: "var(--text-muted)", fontSize: 11.5 }}>{c.campaignName}</div>
                      </td>
                      {s ? (
                        <>
                          <td>{s.edad ?? "—"}</td>
                          <td>{s.genero}</td>
                          <td>
                            <Lista items={s.ubicaciones} />
                            {s.excluidas.length > 0 && <div style={{ color: "var(--text-muted)", fontSize: 11.5 }}>Excluye: <Lista items={s.excluidas} /></div>}
                          </td>
                          <td>
                            <Lista items={[...s.intereses, ...s.comportamientos]} />
                            {s.advantage && <div style={{ color: "var(--text-muted)", fontSize: 11.5 }}>Advantage+: Meta puede ampliar la audiencia</div>}
                          </td>
                          <td>
                            <Lista items={s.audiencias} />
                            {s.audienciasExcluidas.length > 0 && <div style={{ color: "var(--text-muted)", fontSize: 11.5 }}>Excluye: <Lista items={s.audienciasExcluidas} /></div>}
                          </td>
                          <td>{s.dondeSeMuestra}</td>
                        </>
                      ) : (
                        <td colSpan={6} style={{ color: "var(--text-muted)" }}>Windsor no trajo la segmentación de este conjunto.</td>
                      )}
                      <td className="num">{ARS(c.spend)}</td>
                      {c.presupuesto?.nivel === "campaña" ? (
                        <td colSpan={4} style={{ color: "var(--text-muted)" }}>Va con el presupuesto de su campaña (ver arriba)</td>
                      ) : (
                        <CeldasEjecucion presupuesto={c.presupuesto} gasto={c.spend} periodo={periodo} />
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {lista.length > POR_PAGINA && (
            <div style={{ marginTop: 10 }}>
              <button className="btn" onClick={() => setVerTodos((v) => !v)}>{verTodos ? "Ver menos" : `Ver los ${lista.length} conjuntos`}</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
