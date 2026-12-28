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
const HOJA = "TAQUION_PROYECTADO_VS_GASTO_2027";
const BUSCAR_HOJA = `https://drive.google.com/drive/search?q=${encodeURIComponent(HOJA)}`;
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
    <div style={{ flex: "1 1 150px", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 12px" }}>
      <div style={{ ...GRIS, textTransform: "uppercase", letterSpacing: ".05em" }}>{titulo}</div>
      <div style={{ fontSize: 21, fontWeight: 800, lineHeight: 1.25, fontVariantNumeric: "tabular-nums" }}>{valor}</div>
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

const gasto = (m: Montos) => <td className="num" title={m.proyectado ? `Proyectado: ${plata(m.proyectado)}` : undefined}>{m.gastado || m.proyectado ? plata(m.gastado) : "—"}</td>;

/** Las tablas largas se desplazan dentro de su recuadro. */
const CAJA = { maxHeight: "46vh", overflow: "auto" } as const;
const FILA = { display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 12 } as const;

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
  // Con hoja por cliente, el total del mes es el de sus filas (proyectado y consumido de los mismos clientes); el resto va aparte.
  const enHoja = new Set((mensual.data?.filasHoja ?? []).map(idDe));
  const separa = enHoja.size > 0 && !elegida;
  const delTotal = separa ? delMes.filter((c) => enHoja.has(c.id)) : delMes;
  const fuera = separa ? delMes.filter((c) => !enHoja.has(c.id)) : [];
  const gastoFuera = fuera.reduce((a, c) => a + c.gastado, 0);
  const totalMes = delTotal.reduce((a, c) => ({ proyectado: a.proyectado + c.proyectado, gastado: a.gastado + c.gastado }), { proyectado: 0, gastado: 0 });
  // El porcentaje solo compara cuentas con presupuesto: el gasto de las demás lo inflaría.
  const conPresupuesto = delTotal.filter((c) => c.proyectado > 0);
  const comparable = { proyectado: totalMes.proyectado, gastado: conPresupuesto.reduce((a, c) => a + c.gastado, 0) };
  const sinPresupuesto = totalMes.gastado - comparable.gastado;
  const deLaSemana = (semana.data?.clientes ?? []).filter((c) => !elegida || c.id === elegida);
  const sin = deLaSemana.some((c) => c.actual.seguidores === null) ? null : 0;
  const actual = deLaSemana.reduce((a, c) => sumarMetricas(a, c.actual), metricasVacias(sin));
  const anterior = deLaSemana.reduce((a, c) => sumarMetricas(a, c.anterior), metricasVacias(sin));
  const hayOtras = delMes.some((c) => c.porPlataforma.otras.proyectado || c.porPlataforma.otras.gastado);
  const avisos = [...new Set([...(mensual.data?.warnings ?? []), ...(semana.data?.warnings ?? []), ...(redes.data?.warnings ?? [])])];
  const rango = (d: string) => `${corta(d)} al ${corta(sumarDias(d, 6))}`;

  const seguidoresDe = (id: string, campo: "total" | "nuevos") =>
    redes.data ? oNada(sumaDe(redes.data.cuentas.filter((f) => f.clienteId === id), campo)) : redes.error ? "—" : "…";

  const sumaPlataforma = (p: "meta" | "google" | "otras") => delTotal.reduce((a, c) => ({ proyectado: a.proyectado + c.porPlataforma[p].proyectado, gastado: a.gastado + c.porPlataforma[p].gastado }), { proyectado: 0, gastado: 0 });
  const columnas = 4 + (comparable.proyectado > 0 ? 1 : 0) + (hayOtras ? 1 : 0) + 3;
  const filaCliente = (c: (typeof delMes)[number]) => (
    <tr key={c.id}>
      <td><button type="button" onClick={() => setCuenta(c.id)} style={{ background: "none", border: 0, padding: 0, color: "var(--accent)", cursor: "pointer", font: "inherit" }}>{c.nombre}</button></td>
      <td className="num">{c.proyectado ? plata(c.proyectado) : "—"}</td>
      <td className="num"><b>{plata(c.gastado)}</b></td>
      {comparable.proyectado > 0 && <td className="num">{consumo(c)}</td>}
      {gasto(c.porPlataforma.meta)}{gasto(c.porPlataforma.google)}
      {hayOtras && gasto(c.porPlataforma.otras)}
      <td className="num">{seguidoresDe(c.id, "total")}</td>
      <td className="num">{seguidoresDe(c.id, "nuevos")}</td>
    </tr>
  );

  return (
    <div className="wrap">
      <MediosHeader sub="Presupuesto, semana y seguidores por cliente" session={session} />
      <MediosSubnav current="/proyectado" session={session} />

      {cuentas.size > 0 && (
        <div className="tabs" role="tablist" style={{ marginBottom: 12 }}>
          {[["", "Todas"] as const, ...cuentas].map(([id, nombre]) => (
            <button key={id || "todas"} type="button" role="tab" className="tab" aria-selected={elegida === id} onClick={() => setCuenta(id)}>{nombre}</button>
          ))}
        </div>
      )}
      {avisos.map((w) => <div className="mock-note" key={w}><span>{w}</span></div>)}

      <div className="card">
        <div className="card-head" style={{ alignItems: "center" }}>
          <h2>Proyectado contra consumido</h2>
          <label>Mes{" "}
            <select value={mes} onChange={(e) => setMes(e.target.value)}>
              {mesesElegibles(hoy).map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}
            </select>
          </label>
        </div>
        {mensual.error && <div className="mock-note"><span>{mensual.error}</span></div>}
        {redes.error && <div className="mock-note"><span>Seguidores: {redes.error}</span></div>}
        {!mensual.data ? (!mensual.error && <p>Cargando…</p>) : (
          <>
            <div style={FILA}>
              <Grande titulo="Proyectado del mes" valor={totalMes.proyectado ? plata(totalMes.proyectado) : "Sin cargar"} />
              <Grande titulo="Consumido" valor={plata(totalMes.gastado)} detalle={[mensual.data.hasta ? `hasta el ${corta(mensual.data.hasta)}` : "el mes no empezó", gastoFuera ? `aparte, ${plata(gastoFuera)} fuera de la hoja` : ""].filter(Boolean).join(" · ")} />
              {comparable.proyectado > 0 && <Grande titulo="% del proyectado" valor={consumo(comparable)} detalle={comparable.proyectado && sinPresupuesto ? `sin contar ${plata(sinPresupuesto)} sin presupuesto` : undefined} />}
              {elegida && <Grande titulo="Seguidores totales" valor={seguidoresDe(elegida, "total")} />}
              {elegida && <Grande titulo={`Nuevos ${rango(desde)}`} valor={seguidoresDe(elegida, "nuevos")}
                detalle={redes.data ? `${variacion(sumaDe(ambas, "nuevos"), sumaDe(ambas, "antes"))}semana anterior ${oNada(sumaDe(deRedes, "antes"))}` : undefined} />}
            </div>
            <div className="table-scroll-x" style={CAJA}>
              {elegida ? (
                <table className="datatable">
                  <thead><tr><th>Campaña</th><th>Plataforma</th><th className="num">Proyectado</th><th className="num">Consumido</th>{comparable.proyectado > 0 && <th className="num">% del proyectado</th>}</tr></thead>
                  <tbody>
                    {(delMes[0]?.campanas ?? []).map((c, i) => (
                      <tr key={`${c.nombre}-${i}`}>
                        <td>{c.nombre}</td><td>{PLATAFORMA[c.columna]}</td>
                        <td className="num">{c.proyectado ? plata(c.proyectado) : "—"}</td>
                        <td className="num">{plata(c.gastado)}</td>{comparable.proyectado > 0 && <td className="num">{consumo(c)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="datatable">
                  <thead>
                    <tr>
                      <th>Cliente</th><th className="num">Proyectado</th><th className="num">Consumido</th>{comparable.proyectado > 0 && <th className="num">% del proyectado</th>}<th className="num">Meta</th><th className="num">Google</th>{hayOtras && <th className="num">TikTok</th>}
                      <th className="num" title="Total de sus redes: quien sigue en dos cuenta dos veces">Seguidores</th>
                      <th className="num" title="Seguidores ganados en la semana elegida abajo, con y sin pauta">Nuevos {rango(desde)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {delTotal.map(filaCliente)}
                    {separa && (
                      <tr style={{ fontWeight: 700, background: "var(--surface-2)" }}>
                        <td>Total de la hoja</td>
                        <td className="num">{plata(totalMes.proyectado)}</td>
                        <td className="num">{plata(totalMes.gastado)}</td>
                        {comparable.proyectado > 0 && <td className="num">{consumo(comparable)}</td>}
                        {gasto(sumaPlataforma("meta"))}{gasto(sumaPlataforma("google"))}
                        {hayOtras && gasto(sumaPlataforma("otras"))}
                        <td /><td />
                      </tr>
                    )}
                    {fuera.length > 0 && <tr><td colSpan={columnas} style={GRIS}>Fuera de la hoja (no suman al total)</td></tr>}
                    {fuera.map(filaCliente)}
                  </tbody>
                </table>
              )}
            </div>
            <div style={{ ...GRIS, marginTop: 10 }}>
              El presupuesto se carga en <a href={BUSCAR_HOJA} target="_blank" rel="noreferrer">{HOJA}</a>, una pestaña por mes, desde enero de 2027.
              {anual ? " Cada mes nuevo se suma a «PARA_PULSO»." : ` ${nombreMes(mes)} es anterior a esa hoja.`}
            </div>
          </>
        )}
      </div>

      <div className="card">
        <div className="card-head" style={{ alignItems: "center" }}>
          <div>
            <h2>Semana contra semana</h2>
            <div className="card-sub">{rango(desde)} contra {rango(sumarDias(desde, -7))}</div>
          </div>
          <label>Semana{" "}
            <select value={desde} onChange={(e) => setDesde(e.target.value)}>
              {semanas.map((s) => <option key={s} value={s}>{rango(s)}</option>)}
            </select>
          </label>
        </div>
        {semana.error && <div className="mock-note"><span>{semana.error}</span></div>}
        {!semana.data ? (!semana.error && <p>Cargando…</p>) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
            {INDICADORES.map((i) => {
              const b = i.de(anterior);
              return <Grande key={i.titulo} titulo={i.titulo} valor={i.de(actual) === null ? "—" : i.como(i.de(actual)!)} detalle={`${variacion(i.de(actual), b)}antes ${b === null ? "—" : i.como(b)}`} />;
            })}
          </div>
        )}
        {elegida && deLaSemana[0] && (
          <div className="table-scroll-x" style={{ ...CAJA, marginTop: 12 }}>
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
    </div>
  );
}
