"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchJson } from "@/lib/clientFetch";
import { ErrorPanel, LoadingPanel } from "./StatusUI";
import type { ConjuntoSegmentado } from "@/lib/segmentacion";

/**
 * Cuentas: segmentación configurada en Meta, un renglón por conjunto de anuncios (ruta /api/cuentas/segmentacion).
 * Es información INTERNA: esta tarjeta no se usa en la vista del link compartido con clientes (CompartidoView) y la ruta no existe bajo /api/compartido.
 */

const ARS = (n: number) => n.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
const clean = (err: any) => String(err?.message || err).replace(/^HTTP \d+ — /, "");
const POR_PAGINA = 15;
const MAX_ITEMS = 6;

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
    fetchJson<{ items: ConjuntoSegmentado[]; warnings?: string[] }>(url)
      .then((d) => {
        setItems(d.items);
        setAvisos(d.warnings ?? []);
      })
      .catch((e) => setError(clean(e)))
      .finally(() => setLoading(false));
  }, [url]);
  useEffect(cargar, [cargar]);

  const hayEstado = !!items?.some((c) => c.activo !== undefined);
  const filtrar = soloActivos && hayEstado;
  const lista = useMemo(() => (filtrar ? (items ?? []).filter((c) => c.activo) : (items ?? [])), [items, filtrar]);
  const visibles = verTodos ? lista : lista.slice(0, POR_PAGINA);

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Segmentación: Meta</h2>
          <div className="card-sub">
            Lo que está configurado en Meta para cada conjunto de anuncios: a quién se le muestra y dónde. Solo conjuntos con gasto en el período. <b>Es información interna: no se ve en el link que se comparte con clientes.</b>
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
                  <th className="num">Gasto</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((c) => {
                  const s = c.segmentacion;
                  return (
                    <tr key={c.accountId + ":" + c.adsetId}>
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
