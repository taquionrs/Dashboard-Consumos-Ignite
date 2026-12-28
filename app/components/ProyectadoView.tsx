"use client";

import { useEffect, useState } from "react";
import { MediosHeader, MediosSubnav } from "./PageChrome";
import { fetchJson } from "@/lib/clientFetch";
import type { Session } from "@/lib/access";
import {
  FILAS_FIJAS, PRIMER_MES_HOJA_ANUAL, idDe, mesesElegibles, metricasVacias, semanasCerradas, sumarDias, sumarMetricas,
  type FilaSeguidores, type Metricas, type Montos, type ProyectadoRespuesta, type SeguidoresRespuesta, type SemanaRespuesta,
} from "@/lib/proyectadoCore";

/** Por cuenta: presupuesto del mes contra lo gastado, y la semana cerrada contra la anterior. Datos: /api/proyectado y /api/proyectado/semana. */

const hoyIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());
const nombreMes = (mes: string) => new Date(`${mes}-15T12:00:00Z`).toLocaleDateString("es-AR", { timeZone: "UTC", month: "long", year: "numeric" });
const corta = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const plata = (n: number) => n.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
const numero = (n: number) => Math.round(n).toLocaleString("es-AR");
const consumo = (m: Montos) => (m.proyectado > 0 ? `${Math.round((m.gastado / m.proyectado) * 100)}%` : "—");
const PLATAFORMA = { meta: "Meta", google: "Google", otras: "TikTok" } as const;
const limpiar = (err: any) => String(err?.message || err).replace(/^HTTP \d+ — /, "");
const RED: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", youtube: "YouTube" };
// Búsqueda por nombre: abre la hoja solo a quien tiene acceso, sin dejar su enlace en el código.
const HOJA = "Hoja maestra de proyectados - IGNITE";
const HOJA_ANUAL = "TAQUION_PROYECTADO_VS_GASTO_2027";
const buscarEnDrive = (nombre: string) => `https://drive.google.com/drive/search?q=${encodeURIComponent(nombre)}`;
const oNada = (n: number | null) => (n === null ? "—" : numero(n));
const sumaDe = (filas: FilaSeguidores[], campo: "total" | "nuevos" | "antes") =>
  filas.some((f) => f[campo] !== null) ? filas.reduce((a, f) => a + (f[campo] ?? 0), 0) : null;
const GRIS = { color: "var(--text-muted)", fontSize: 11.5, fontWeight: 400 } as const;

function useDatos<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let vigente = true;
    setData(null);
    setError(null);
    fetchJson<T>(url).then((r) => vigente && setData(r)).catch((err) => vigente && setError(limpiar(err)));
    return () => { vigente = false; };
  }, [url]);
  return { data, error };
}

function Grande({ titulo, valor, detalle }: { titulo: string; valor: string; detalle?: string }) {
  return (
    <div style={{ flex: "1 1 190px", border: "1px solid var(--border)", borderRadius: 8, padding: "14px 16px" }}>
      <div style={{ ...GRIS, textTransform: "uppercase", letterSpacing: ".05em" }}>{titulo}</div>
      <div style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.2, fontVariantNumeric: "tabular-nums" }}>{valor}</div>
      {detalle && <div style={GRIS}>{detalle}</div>}
    </div>
  );
}

const variacion = (a: number | null, b: number | null) =>
  a === null || b === null || b === 0 ? "" : `${a >= b ? "▲" : "▼"} ${Math.abs(Math.round(((a - b) / b) * 100))}% · `;

const INDICADORES: { titulo: string; de: (m: Metricas) => number | null; como: (n: number) => string }[] = [
  { titulo: "Inversión", de: (m) => m.inversion, como: plata },
  { titulo: "Impresiones", de: (m) => m.impresiones, como: numero },
  { titulo: "Clics", de: (m) => m.clics, como: numero },
  { titulo: "Costo por clic", de: (m) => (m.clics ? m.inversion / m.clics : null), como: plata },
  { titulo: "Seguidores por pauta (Meta)", de: (m) => m.seguidores, como: numero },
  { titulo: "Costo por seguidor (Meta)", de: (m) => (m.seguidores ? m.inversionMeta / m.seguidores : null), como: plata },
];

const Valor = ({ m, i }: { m: Metricas; i: (typeof INDICADORES)[number] }) => {
  const v = i.de(m);
  return <>{v === null ? "—" : i.como(v)}</>;
};

function Celda({ m }: { m: Montos }) {
  if (!m.proyectado && !m.gastado) return <td className="num">—</td>;
  return (
    <td className="num">
      {plata(m.gastado)}
      <div style={GRIS}>{m.proyectado ? `de ${plata(m.proyectado)}` : "sin proyectado"}</div>
    </td>
  );
}

export default function ProyectadoView({ session }: { session: Session }) {
  const hoy = hoyIso();
  const semanas = semanasCerradas(hoy);
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [desde, setDesde] = useState(semanas[0]);
  const [cuenta, setCuenta] = useState("");
  const mensual = useDatos<ProyectadoRespuesta>(`/api/proyectado?mes=${mes}`);
  const semana = useDatos<SemanaRespuesta>(`/api/proyectado/semana?desde=${desde}`);

  const redes = useDatos<SeguidoresRespuesta>(`/api/proyectado/seguidores?desde=${desde}`);

  const anual = mes >= PRIMER_MES_HOJA_ANUAL;
  // Las filas fijas: las de la hoja del mes si las trae; si no, las de siempre.
  const fijas: readonly string[] = mensual.data?.filasHoja ?? FILAS_FIJAS;
  // Las pestañas: primero las de la tabla de Cuentas y después el resto de las cuentas con pauta.
  const cuentas = new Map<string, string>(fijas.map((n) => [idDe(n), n]));
  mensual.data?.clientes.forEach((c) => cuentas.set(c.id, c.nombre));
  semana.data?.clientes.forEach((c) => cuentas.has(c.id) || cuentas.set(c.id, c.nombre));
  const elegida = cuentas.has(cuenta) ? cuenta : "";

  const sinDatos = (id: string, nombre: string) => ({ id, nombre, proyectado: 0, gastado: 0, campanas: [], porPlataforma: { meta: { proyectado: 0, gastado: 0 }, google: { proyectado: 0, gastado: 0 }, otras: { proyectado: 0, gastado: 0 } } });
  const conFijas = [
    ...fijas.map((n) => mensual.data?.clientes.find((c) => c.id === idDe(n)) ?? sinDatos(idDe(n), n)),
    ...(mensual.data?.clientes ?? []).filter((c) => !fijas.some((n) => idDe(n) === c.id)),
  ];
  const delMes = conFijas.filter((c) => !elegida || c.id === elegida);
  const deRedes = (redes.data?.cuentas ?? []).filter((c) => !elegida || c.clienteId === elegida);
  const ambas = deRedes.filter((f) => f.nuevos !== null && f.antes !== null);
  const totalMes = delMes.reduce((a, c) => ({ proyectado: a.proyectado + c.proyectado, gastado: a.gastado + c.gastado }), { proyectado: 0, gastado: 0 });
  // El porcentaje solo compara cuentas con presupuesto: el gasto de las demás lo inflaría.
  const conPresupuesto = delMes.filter((c) => c.proyectado > 0);
  const comparable = { proyectado: totalMes.proyectado, gastado: conPresupuesto.reduce((a, c) => a + c.gastado, 0) };
  const sinPresupuesto = totalMes.gastado - comparable.gastado;
  const deLaSemana = (semana.data?.clientes ?? []).filter((c) => !elegida || c.id === elegida);
  const sin = deLaSemana.some((c) => c.actual.seguidores === null) ? null : 0;
  const actual = deLaSemana.reduce((a, c) => sumarMetricas(a, c.actual), metricasVacias(sin));
  const anterior = deLaSemana.reduce((a, c) => sumarMetricas(a, c.anterior), metricasVacias(sin));
  const hayOtras = delMes.some((c) => c.porPlataforma.otras.proyectado || c.porPlataforma.otras.gastado);
  const avisos = [...new Set([...(mensual.data?.warnings ?? []), ...(semana.data?.warnings ?? []), ...(redes.data?.warnings ?? [])])];
  const rango = (d: string) => `${corta(d)} al ${corta(sumarDias(d, 6))}`;

  return (
    <div className="wrap">
      <MediosHeader sub="Por cuenta: presupuesto contra gasto, y la semana cerrada contra la anterior" session={session} />
      <MediosSubnav current="/proyectado" session={session} />

      {cuentas.size > 0 && (
        <div className="tabs" role="tablist" style={{ marginBottom: 14 }}>
          {[["", "Todas"] as const, ...cuentas].map(([id, nombre]) => (
            <button key={id || "todas"} type="button" role="tab" className="tab" aria-selected={elegida === id} onClick={() => setCuenta(id)}>{nombre}</button>
          ))}
        </div>
      )}
      {mensual.error && <div className="mock-note"><span>{mensual.error}</span></div>}
      {semana.error && <div className="mock-note"><span>{semana.error}</span></div>}
      {avisos.map((w) => <div className="mock-note" key={w}><span>{w}</span></div>)}

      <div className="card">
        <div className="card-head">
          <h2>Proyectado contra gastado</h2>
          <label>Mes{" "}
            <select value={mes} onChange={(e) => setMes(e.target.value)}>
              {mesesElegibles(hoy).map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}
            </select>
          </label>
        </div>
        <div className="mock-note">
          {anual ? (
            <span>
              El presupuesto de {nombreMes(mes)} se carga en <b>«{HOJA_ANUAL}»</b> (Google Sheets), una pestaña por mes. Pulso lo lee solo;
              la primera vez de cada mes nuevo hay que sumar su pestaña a «PARA_PULSO».{" "}
              <a href={buscarEnDrive(HOJA_ANUAL)} target="_blank" rel="noreferrer">Buscar la hoja en Drive</a>
            </span>
          ) : (
          <span>
            El presupuesto proyectado se carga en la <b>«{HOJA}»</b> (Google Sheets): una fila por campaña con las columnas
            <b> cliente, plataforma, mes, cuenta, campaña, presupuesto_proyectado</b>. Lo que cargues aparece acá en unos minutos.{" "}
            <a href={buscarEnDrive(HOJA)} target="_blank" rel="noreferrer">Buscar la hoja en Drive</a>
          </span>
          )}
        </div>
        {!mensual.data ? (!mensual.error && <p>Cargando…</p>) : (
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Grande titulo="Proyectado del mes" valor={totalMes.proyectado ? plata(totalMes.proyectado) : "Sin cargar"} detalle={totalMes.proyectado ? undefined : `La hoja no tiene ${nombreMes(mes)}`} />
            <Grande titulo="Gastado" valor={plata(totalMes.gastado)} detalle={mensual.data.hasta ? `hasta el ${corta(mensual.data.hasta)}` : "el mes no empezó"} />
            <Grande titulo="Consumido" valor={consumo(comparable)} detalle={comparable.proyectado && sinPresupuesto ? `sin contar ${plata(sinPresupuesto)} de cuentas sin presupuesto` : undefined} />
          </div>
        )}
      </div>

      {mensual.data && delMes.length > 0 && (
        <div className="card">
          <h2>{elegida ? "Campañas del mes" : "Consumo por cliente"}</h2>
          <div className="table-scroll-x">
            {elegida ? (
              <table className="datatable">
                <thead><tr><th>Campaña</th><th>Plataforma</th><th className="num">Proyectado</th><th className="num">Gastado</th><th className="num">Consumido</th></tr></thead>
                <tbody>
                  {delMes[0].campanas.map((c, i) => (
                    <tr key={`${c.nombre}-${i}`}>
                      <td>{c.nombre}</td><td>{PLATAFORMA[c.columna]}</td>
                      <td className="num">{c.proyectado ? plata(c.proyectado) : "Sin cargar"}</td>
                      <td className="num">{plata(c.gastado)}</td><td className="num">{consumo(c)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="datatable">
                <thead><tr><th>Cliente</th><th className="num">Total consumido</th><th className="num">Meta</th><th className="num">Google</th>{hayOtras && <th className="num">TikTok</th>}<th className="num">% del proyectado</th></tr></thead>
                <tbody>
                  {delMes.map((c) => (
                    <tr key={c.id}>
                      <td><button type="button" onClick={() => setCuenta(c.id)} style={{ background: "none", border: 0, padding: 0, color: "var(--accent)", cursor: "pointer", font: "inherit" }}>{c.nombre}</button></td>
                      <Celda m={c} /><Celda m={c.porPlataforma.meta} /><Celda m={c.porPlataforma.google} />
                      {hayOtras && <Celda m={c.porPlataforma.otras} />}
                      <td className="num">{consumo(c)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-head">
          <h2>Semana contra semana</h2>
          <label>Semana{" "}
            <select value={desde} onChange={(e) => setDesde(e.target.value)}>
              {semanas.map((s) => <option key={s} value={s}>{rango(s)}</option>)}
            </select>
          </label>
        </div>
        <div className="card-sub" style={{ marginBottom: 10 }}>{rango(desde)} contra {rango(sumarDias(desde, -7))}</div>
        {!semana.data ? (!semana.error && <p>Cargando…</p>) : (
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            {INDICADORES.map((i) => {
              const b = i.de(anterior);
              return <Grande key={i.titulo} titulo={i.titulo} valor={i.de(actual) === null ? "—" : i.como(i.de(actual)!)} detalle={`${variacion(i.de(actual), b)}antes ${b === null ? "—" : i.como(b)}`} />;
            })}
          </div>
        )}
        {elegida && deLaSemana[0] && (
          <div className="table-scroll-x" style={{ marginTop: 16 }}>
            <table className="datatable">
              <thead>
                <tr><th>Campaña</th><th>Plataforma</th>{INDICADORES.map((i) => <th key={i.titulo} className="num">{i.titulo}</th>)}</tr>
              </thead>
              <tbody>
                {deLaSemana[0].campanas.map((c) => (
                  <tr key={c.nombre}>
                    <td>{c.nombre}</td>
                    <td>{PLATAFORMA[c.columna]}</td>
                    {INDICADORES.map((i) => (
                      <td key={i.titulo} className="num"><Valor m={c.actual} i={i} /><div style={GRIS}>antes <Valor m={c.anterior} i={i} /></div></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h2>Seguidores totales de las redes</h2>
        <div className="card-sub" style={{ marginBottom: 10 }}>Todo el crecimiento, con y sin pauta. Semana del {rango(desde)}. Una persona que sigue en dos redes cuenta dos veces.</div>
        {redes.error && <div className="mock-note"><span>{redes.error}</span></div>}
        {!redes.data ? (!redes.error && <p>Cargando…</p>) : deRedes.length === 0 ? (
          <p>No hay redes reconocidas para esta pestaña entre las que están conectadas.</p>
        ) : (
          <>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Grande titulo="Seguidores totales" valor={oNada(sumaDe(deRedes, "total"))} />
              <Grande titulo="Ganados en la semana" valor={oNada(sumaDe(deRedes, "nuevos"))}
                detalle={`${variacion(sumaDe(ambas, "nuevos"), sumaDe(ambas, "antes"))}semana anterior ${oNada(sumaDe(deRedes, "antes"))}`} />
            </div>
            <div className="table-scroll-x" style={{ marginTop: 16 }}>
              <table className="datatable">
                <thead><tr><th>Cuenta</th><th>Red</th><th className="num">Total</th><th className="num">Ganados en la semana</th><th className="num">Semana anterior</th></tr></thead>
                <tbody>
                  {deRedes.map((c) => (
                    <tr key={`${c.red}-${c.nombre}`}>
                      <td>{c.nombre}</td><td>{RED[c.red] ?? c.red}</td>
                      <td className="num">{oNada(c.total)}</td><td className="num">{oNada(c.nuevos)}</td><td className="num">{oNada(c.antes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
