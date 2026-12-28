"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "./PageChrome";
import { fetchJson } from "@/lib/clientFetch";
import type { Session } from "@/lib/access";
import { mesesElegibles, type CampanaProyectada, type Montos, type ProyectadoRespuesta } from "@/lib/proyectadoCore";

/** Presupuesto del mes por cliente, en Meta y Google, contra lo gastado. Datos: /api/proyectado (hoja maestra + Windsor). */

const hoyIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const nombreMes = (mes: string) => new Date(`${mes}-15T12:00:00Z`).toLocaleDateString("es-AR", { timeZone: "UTC", month: "long", year: "numeric" });
const plata = (n: number) => n.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
const consumo = (m: Montos) => (m.proyectado > 0 ? `${Math.round((m.gastado / m.proyectado) * 100)}%` : "—");
const PLATAFORMA = { meta: "Meta", google: "Google", otras: "Otras" } as const;

function Celda({ m }: { m: Montos }) {
  if (!m.proyectado && !m.gastado) return <td className="num">—</td>;
  return (
    <td className="num">
      {m.proyectado ? plata(m.proyectado) : "—"}
      <div style={{ color: "var(--text-muted)", fontSize: 11.5, fontWeight: 400 }}>gastado {plata(m.gastado)}</div>
    </td>
  );
}

function Campanas({ titulo, filas }: { titulo: string; filas: CampanaProyectada[] }) {
  return (
    <div className="card">
      <h2>{titulo}</h2>
      <div className="table-scroll-x">
        <table className="datatable">
          <thead>
            <tr><th>Campaña</th><th>Plataforma</th><th className="num">Proyectado</th><th className="num">Gastado</th><th className="num">Consumido</th></tr>
          </thead>
          <tbody>
            {filas.map((c, i) => (
              <tr key={`${c.nombre}-${i}`}>
                <td>{c.nombre}</td>
                <td>{PLATAFORMA[c.columna]}</td>
                <td className="num">{c.proyectado ? plata(c.proyectado) : "Sin cargar"}</td>
                <td className="num">{plata(c.gastado)}</td>
                <td className="num">{consumo(c)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ProyectadoView({ session }: { session: Session }) {
  const hoy = hoyIso();
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [cliente, setCliente] = useState("");
  const [data, setData] = useState<ProyectadoRespuesta | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    setData(null);
    setError(null);
    fetchJson<ProyectadoRespuesta>(`/api/proyectado?mes=${mes}`)
      .then((r) => vigente && setData(r))
      .catch((err) => vigente && setError(String(err?.message || err).replace(/^HTTP \d+ — /, "")));
    return () => { vigente = false; };
  }, [mes]);

  const elegido = data?.clientes.find((c) => c.id === cliente) ?? null;
  const filas = data ? (elegido ? [elegido] : data.clientes) : [];
  const hayOtras = filas.some((c) => c.porPlataforma.otras.proyectado || c.porPlataforma.otras.gastado);
  const total = (sel: (c: (typeof filas)[number]) => Montos): Montos =>
    filas.reduce((a, c) => ({ proyectado: a.proyectado + sel(c).proyectado, gastado: a.gastado + sel(c).gastado }), { proyectado: 0, gastado: 0 });
  const sinAsignar = data?.sinAsignar ?? [];
  const gastoSinAsignar = sinAsignar.reduce((a, c) => a + c.gastado, 0);

  return (
    <div className="wrap">
      <PageHeader title="Pulso Ignite — Proyectado del mes" sub="Presupuesto de la hoja maestra por cliente, contra lo gastado en cada plataforma" session={session} current="proyectado" />

      <div className="card">
        <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <label>Mes{" "}
            <select value={mes} onChange={(e) => setMes(e.target.value)}>
              {mesesElegibles(hoy).map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}
            </select>
          </label>
          <label>Cliente{" "}
            <select value={elegido ? cliente : ""} onChange={(e) => setCliente(e.target.value)}>
              <option value="">Todos los clientes</option>
              {(data?.clientes ?? []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
        </div>
      </div>

      {error && <div className="mock-note"><span>{error}</span></div>}
      {data?.warnings?.map((w) => <div className="mock-note" key={w}><span>{w}</span></div>)}
      {!data && !error && <div className="card">Cargando…</div>}

      {data && (
        <div className="card">
          <h2>{elegido ? elegido.nombre : "Por cliente"}</h2>
          <div className="card-sub">{data.hasta ? `Gasto hasta el ${data.hasta.split("-").reverse().join("/")}` : "Mes que todavía no empezó: solo lo proyectado"}</div>
          {filas.length === 0 ? (
            <p>La hoja maestra no tiene nada cargado para {nombreMes(mes)}.</p>
          ) : (
            <div className="table-scroll-x">
              <table className="datatable">
                <thead>
                  <tr>
                    <th>Cliente</th><th className="num">Total proyectado</th><th className="num">Meta</th><th className="num">Google</th>
                    {hayOtras && <th className="num">Otras</th>}
                    <th className="num">Consumido</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((c) => (
                    <tr key={c.id}>
                      <td><button type="button" onClick={() => setCliente(c.id)} style={{ background: "none", border: 0, padding: 0, color: "var(--accent)", cursor: "pointer", font: "inherit" }}>{c.nombre}</button></td>
                      <Celda m={c} />
                      <Celda m={c.porPlataforma.meta} />
                      <Celda m={c.porPlataforma.google} />
                      {hayOtras && <Celda m={c.porPlataforma.otras} />}
                      <td className="num">{consumo(c)}</td>
                    </tr>
                  ))}
                  {!elegido && (
                    <tr>
                      <td><b>Total</b></td>
                      <Celda m={total((c) => c)} />
                      <Celda m={total((c) => c.porPlataforma.meta)} />
                      <Celda m={total((c) => c.porPlataforma.google)} />
                      {hayOtras && <Celda m={total((c) => c.porPlataforma.otras)} />}
                      <td className="num"><b>{consumo(total((c) => c))}</b></td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {elegido && <Campanas titulo={`Campañas de ${elegido.nombre}`} filas={elegido.campanas} />}
      {data && !elegido && sinAsignar.length > 0 && (
        <Campanas titulo={`Gasto sin asignar a un cliente: ${plata(gastoSinAsignar)}`} filas={sinAsignar} />
      )}
    </div>
  );
}
