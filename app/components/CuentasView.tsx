"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CLIENTES_COMUNIDADES, clientePorId, organicaEsDeCliente, type ClienteComunidad } from "@/lib/clientesComunidades";
import ClienteAnuncios from "./ClienteAnuncios";
import CreatividadesCard from "./CreatividadesCard";
import CompartirCard from "./CompartirCard";
import RegistroLinksCard from "./RegistroLinksCard";
import SegmentacionCard from "./SegmentacionCard";
import { PageHeader } from "./PageChrome";
import { ErrorPanel, LoadingPanel } from "./StatusUI";
import { fetchJson } from "@/lib/clientFetch";
import type { Session } from "@/lib/access";
import { CATEGORIAS_GASTO, MARCAS_CONOCIDAS, SIN_CLASIFICAR, type GastoManual, type Grupo, type Linea, type LineaConEjecucion, type PresupuestoAnual, type Resumen } from "@/lib/cuentasCore";
import type { CuentasAudit } from "@/lib/cuentas";
import type { CuentaOrganica, PostOrganico } from "@/lib/organicoCore";

/**
 * Cuentas: el gasto real de Meta ordenado como lo hace la planilla del equipo (por marca, ocasión y
 * objetivo) y comparado con el presupuesto del año por línea (ejecutado, % y saldo).
 * Datos: /api/cuentas. El presupuesto se edita acá mismo y queda guardado con quién lo cambió.
 */

interface Respuesta {
  configured: boolean;
  presupuesto: PresupuestoAnual | null;
  audit: CuentasAudit[];
  gastos: GastoManual[];
  gastosPorCampana: { campana: string; monto: number; gastos: number }[];
  periodo: { desde: string; hasta: string; dias: number };
  fuente?: string;
  cuentas?: { accountId: string; accountName: string; gasto: number }[];
  cuenta?: string | null;
  cliente?: { id: string; nombre: string } | null;
  tiktokSinDato?: boolean;
  campanasCliente?: { plataforma: "Meta" | "TikTok"; campaignId: string; nombre: string; gasto: number; impresiones: number; alcance: number; clics: number; resultados: number }[];
  resumen?: Resumen;
  ejecucion?: { lineas: LineaConEjecucion[]; sinAsignar: number } | null;
  warnings?: string[];
}

const PRESETS: { key: string; label: string }[] = [
  { key: "plan", label: "Todo el plan" },
  { key: "month", label: "Este mes" },
  { key: "lastmonth", label: "Mes pasado" },
  { key: "28d", label: "Últimos 28 días" },
];

const TZ = "America/Argentina/Buenos_Aires";
const fmtDay = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("es-AR", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });
const fmtDateTime = (iso: string) => new Date(iso).toLocaleString("es-AR", { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const fmtMoney = (n: number | null) => (n === null ? "—" : n.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }));
const fmtNum = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) ? n : 0).toLocaleString("es-AR", { maximumFractionDigits: 0 });
const fmtPct = (n: number | null) => (n === null ? "—" : `${n.toLocaleString("es-AR", { maximumFractionDigits: 1 })} %`);
const clean = (err: any) => String(err?.message || err).replace(/^HTTP \d+ — /, "");
const muted = { color: "var(--text-muted)" } as const;

/**
 * Las planillas de Froneri (presupuesto del año, metas del plan, gastos a mano, gasto por marca / ocasión / objetivo y «marca por ocasión»)
 * piden cargas manuales y se llevan mejor en una planilla común: por ahora están ocultas. Para volver a mostrarlas, poner `true`.
 */
const MOSTRAR_PLANILLAS_FRONERI = false;

export default function CuentasView({ session }: { session: Session }) {
  // «Este mes» por defecto: con «Todo el plan» la carga tarda mucho y TikTok suele fallar, un error que el equipo y los clientes no tienen por qué ver.
  const [versionLinks, setVersionLinks] = useState(0);
  const [preset, setPreset] = useState("month");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [cuenta, setCuenta] = useState<string | null>(null);
  const [clienteId, setClienteId] = useState<string | null>(null);
  const cliente = clientePorId(clienteId);
  const [data, setData] = useState<Respuesta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [editando, setEditando] = useState(false);

  const custom = preset === "custom";
  const listo = !custom || (desde && hasta);

  const cargar = useCallback(() => {
    if (!listo) return;
    setLoading(true);
    setError(null);
    const q = new URLSearchParams(custom ? { range: "custom", from: desde, to: hasta } : { range: preset });
    if (clienteId) q.set("cliente", clienteId);
    else if (cuenta) q.set("cuenta", cuenta);
    fetchJson<Respuesta>(`/api/cuentas?${q}`)
      .then(setData)
      .catch((err) => setError(clean(err)))
      .finally(() => setLoading(false));
  }, [preset, desde, hasta, cuenta, clienteId, custom, listo]);
  useEffect(cargar, [cargar]);

  // La primera vez, quedarse con la cuenta de Froneri si aparece: las propias de Taquión no son parte del plan.
  const [cuentaElegida, setCuentaElegida] = useState(false);
  useEffect(() => {
    if (!cuentaElegida && data?.cuentas) {
      setCuentaElegida(true);
      const f = data.cuentas.find((c) => /froneri/i.test(c.accountName));
      if (f) setCuenta(f.accountId);
    }
  }, [data, cuentaElegida]);

  const r = data?.resumen;

  // Un solo selector: cuentas publicitarias y comunidades. La lista de cuentas se recuerda porque al elegir una comunidad la respuesta no la trae.
  const [cuentasLista, setCuentasLista] = useState<NonNullable<Respuesta["cuentas"]>>([]);
  useEffect(() => {
    if (data?.cuentas && data.cuentas.length > 0) setCuentasLista(data.cuentas);
  }, [data]);
  const seleccion = clienteId ? "c:" + clienteId : cuenta ? "a:" + cuenta : "";
  const elegir = (v: string) => {
    if (v.startsWith("c:")) {
      setClienteId(v.slice(2));
      setCuenta(null);
      if (preset === "plan") setPreset("28d");
    } else {
      setClienteId(null);
      setCuenta(v.startsWith("a:") ? v.slice(2) : null);
    }
  };

  return (
    <div className="wrap">
      <PageHeader title="Pulso Ignite — Cuentas" sub="Gasto de pauta por marca, ocasión y objetivo, contra el presupuesto del año" session={session} current="cuentas" />

      <section className="card">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {PRESETS.map((p) => (
            <button key={p.key} className="chip" aria-pressed={preset === p.key} onClick={() => setPreset(p.key)}>
              {p.label}
            </button>
          ))}
          <button className="chip" aria-pressed={custom} onClick={() => setPreset("custom")}>
            Fechas propias
          </button>
          <label style={{ fontSize: 12.5, marginLeft: "auto" }}>
            Cuenta{" "}
            <select value={seleccion} onChange={(e) => elegir(e.target.value)}>
              <option value="">Todas las de Meta</option>
              {cuentasLista.length > 0 && (
                <optgroup label="Cuentas publicitarias">
                  {cuentasLista.map((c) => (
                    <option key={c.accountId} value={"a:" + c.accountId}>
                      {c.accountName}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Comunidades">
                {CLIENTES_COMUNIDADES.map((c) => (
                  <option key={c.id} value={"c:" + c.id}>
                    {c.nombre}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>
        </div>
        {custom && (
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 10, fontSize: 12.5 }}>
            <label>
              Desde <input type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
            </label>
            <label>
              Hasta <input type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} />
            </label>
            <span style={muted}>Hasta 366 días.</span>
          </div>
        )}
        {data && (
          <div style={{ ...muted, fontSize: 12.5, marginTop: 10 }}>
            {fmtDay(data.periodo.desde)} → {fmtDay(data.periodo.hasta)} ({data.periodo.dias} días) · Fuente: {data.fuente ?? "Meta Ads"} (Windsor.ai). {cliente ? "Los anuncios, las creatividades y la segmentación son solo de Meta; YouTube y programmatic todavía no entran." : "Solo Meta por ahora: TikTok, YouTube y programmatic todavía no entran."}
          </div>
        )}
      </section>

      {loading && <LoadingPanel what="el gasto por marca, ocasión y objetivo" />}
      {error && <ErrorPanel what="la pantalla Cuentas" detail={error} onRetry={cargar} />}
      {data?.warnings?.map((w, i) => (
        <div key={i} className="mock-note">
          <span className="tq-arrow" style={{ color: "var(--status-warning)" }}>↘</span> <span>{w}</span>
        </div>
      ))}
      {MOSTRAR_PLANILLAS_FRONERI && data && !data.configured && (
        <div className="mock-note">
          <span className="tq-arrow" style={{ color: "var(--status-warning)" }}>↘</span>{" "}
          <span>
            <b>El presupuesto no se puede guardar:</b> falta conectar Upstash Redis (KV_REST_API_URL y KV_REST_API_TOKEN).
          </span>
        </div>
      )}

      {MOSTRAR_PLANILLAS_FRONERI && data && !cliente && (
        <PresupuestoCard
          data={data}
          editando={editando}
          onEditar={setEditando}
          onGuardado={() => {
            setEditando(false);
            cargar();
          }}
        />
      )}

      {MOSTRAR_PLANILLAS_FRONERI && !cliente && data?.ejecucion && <MetasCard lineas={data.ejecucion.lineas} periodo={data.periodo} inicio={data.presupuesto?.inicio} />}

      {MOSTRAR_PLANILLAS_FRONERI && !cliente && data?.presupuesto && <GastosCard data={data} onCambio={cargar} />}

      {cliente && data && !loading && <ClienteAnuncios cliente={cliente} desde={data.periodo.desde} hasta={data.periodo.hasta} />}

      {data && !loading && (
        <CreatividadesCard
          ruta="/api/cuentas/creatividades"
          rangeQs={new URLSearchParams({ range: "custom", from: data.periodo.desde, to: data.periodo.hasta }).toString()}
          cliente={cliente?.id ?? null}
          cuenta={cliente ? null : data.cuenta}
        />
      )}

      {data && !loading && (
        <SegmentacionCard
          rangeQs={new URLSearchParams({ range: "custom", from: data.periodo.desde, to: data.periodo.hasta }).toString()}
          cliente={cliente?.id ?? null}
          cuenta={cliente ? null : data.cuenta}
        />
      )}

      {data && !loading && (cliente || data.cuenta) && (
        <CompartirCard
          key={cliente ? "c:" + cliente.id : "a:" + data.cuenta}
          tipo={cliente ? "cliente" : "cuenta"}
          id={cliente ? cliente.id : String(data.cuenta)}
          etiqueta={cliente ? cliente.nombre : (data.cuentas?.find((c) => c.accountId === data.cuenta)?.accountName ?? "este cliente")}
          onCambio={() => setVersionLinks((v) => v + 1)}
        />
      )}

      {data && !loading && <RegistroLinksCard version={versionLinks} />}

      {data && (
        <OrganicoCard
          desde={data.periodo.desde}
          hasta={data.periodo.hasta}
          cliente={cliente}
          cuentaPaga={cliente ? cliente.nombre : (data.cuentas?.find((c) => c.accountId === data.cuenta)?.accountName ?? "")}
          paga={r ? { gasto: r.total.gasto, impresiones: r.total.impresiones, alcance: r.total.alcance } : null}
          tiktokCliente={cliente && !data.tiktokSinDato ? (data.campanasCliente ?? []).filter((f) => f.plataforma === "TikTok").reduce((t, f) => t + f.gasto, 0) : null}
        />
      )}

      {cliente && data?.campanasCliente && !loading && <ClienteCard cliente={cliente} data={data} />}

      {MOSTRAR_PLANILLAS_FRONERI && r && !loading && !cliente && (
        <>
          <section className="card">
            <div className="card-head">
              <div>
                <h2>Gasto del período: {fmtMoney(r.total.gasto)}</h2>
                <div className="card-sub">
                  {fmtNum(r.total.campanas)} campañas · {fmtNum(r.total.impresiones)} impresiones · {fmtNum(r.total.conversiones)} resultados. Marca, ocasión y objetivo se leen del nombre de cada campaña.
                </div>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 20 }}>
              <Desglose titulo="Por marca" grupos={r.porMarca} total={r.total.gasto} nota="«Multimarca» = campañas con más de una marca: no se pueden repartir sin ver cada anuncio." />
              <Desglose titulo="Por ocasión" grupos={r.porOcasion} total={r.total.gasto} />
              <Desglose titulo="Por objetivo" grupos={r.porObjetivo} total={r.total.gasto} />
            </div>
          </section>

          <Matriz r={r} />

          {r.sinClasificar.length > 0 && (
            <section className="card">
              <div className="card-head">
                <div>
                  <h2>Campañas que no se pudieron clasificar ({r.sinClasificar.length})</h2>
                  <div className="card-sub">
                    El nombre no sigue la convención (TQN_ocasión_META_objetivo_…_marca) o usa una ocasión nueva. Se cuentan en «{SIN_CLASIFICAR}» y no se reparten por adivinanza.
                  </div>
                </div>
              </div>
              <div className="table-scroll-x">
                <table className="datatable">
                  <thead>
                    <tr>
                      <th>Campaña</th>
                      <th>Falta</th>
                      <th className="num">Gasto</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.sinClasificar.map((c) => (
                      <tr key={c.nombre}>
                        <td>{c.nombre}</td>
                        <td style={muted}>{c.falta.join(", ")}</td>
                        <td className="num">{fmtMoney(c.gasto)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function Desglose({ titulo, grupos, total, nota }: { titulo: string; grupos: Grupo[]; total: number; nota?: string }) {
  return (
    <div>
      <h3 style={{ fontSize: 13, marginBottom: 6 }}>{titulo}</h3>
      <table className="datatable">
        <thead>
          <tr>
            <th>{titulo.replace("Por ", "")}</th>
            <th className="num">Gasto</th>
            <th className="num">%</th>
          </tr>
        </thead>
        <tbody>
          {grupos.map((g) => (
            <tr key={g.nombre}>
              <td style={g.nombre === SIN_CLASIFICAR ? muted : undefined}>{g.nombre}</td>
              <td className="num">{fmtMoney(g.gasto)}</td>
              <td className="num">{total > 0 ? fmtPct((g.gasto / total) * 100) : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {nota && <div style={{ ...muted, fontSize: 11.5, marginTop: 6 }}>{nota}</div>}
    </div>
  );
}

function Matriz({ r }: { r: Resumen }) {
  const { filas, columnas, valores } = r.marcaPorOcasion;
  if (filas.length === 0) return null;
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Marca por ocasión</h2>
          <div className="card-sub">Cuánto gastó cada marca en cada ocasión.</div>
        </div>
      </div>
      <div className="table-scroll-x">
        <table className="datatable">
          <thead>
            <tr>
              <th>Marca</th>
              {columnas.map((c) => (
                <th key={c} className="num">
                  {c}
                </th>
              ))}
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f}>
                <td>{f}</td>
                {columnas.map((c) => (
                  <td key={c} className="num">
                    {valores[f]?.[c] ? fmtMoney(valores[f][c]) : "—"}
                  </td>
                ))}
                <td className="num">
                  <b>{fmtMoney(Object.values(valores[f] ?? {}).reduce((s, v) => s + v, 0))}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PresupuestoCard({ data, editando, onEditar, onGuardado }: { data: Respuesta; editando: boolean; onEditar: (v: boolean) => void; onGuardado: () => void }) {
  const p = data.presupuesto;
  const ej = data.ejecucion;
  const totalMonto = p ? p.lineas.reduce((s, l) => s + l.monto, 0) : 0;
  const totalEjec = ej ? ej.lineas.reduce((s, l) => s + l.ejecutado, 0) : 0;
  const totalMano = ej ? ej.lineas.reduce((s, l) => s + l.aMano, 0) : 0;

  if (editando || !p) {
    return <Editor inicial={p} puedeGuardar={data.configured} onCancelar={p ? () => onEditar(false) : undefined} onGuardado={onGuardado} />;
  }
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Presupuesto del año por línea</h2>
          <div className="card-sub">
            Plan desde {fmtDay(p.inicio)}. Lo ejecutado suma el gasto de Meta de las marcas de cada línea más los gastos cargados a mano, en el período elegido arriba
            {data.periodo.desde !== p.inicio ? " (para ver el acumulado del plan, elegí «Todo el plan»)" : ""}.
          </div>
        </div>
        <button className="btn" onClick={() => onEditar(true)}>
          Editar presupuesto
        </button>
      </div>
      <div className="table-scroll-x">
        <table className="datatable">
          <thead>
            <tr>
              <th>Línea</th>
              <th>Marcas</th>
              <th className="num">Presupuesto</th>
              <th className="num">Ejecutado</th>
              <th className="num">De eso, a mano</th>
              <th className="num">% ejecutado</th>
              <th className="num">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {(ej?.lineas ?? p.lineas.map((l) => ({ ...l, ejecutado: 0, aMano: 0, plataformas: { gasto: 0, impresiones: 0, alcance: 0, cpm: null }, pct: null, saldo: l.monto }))).map((l) => (
              <tr key={l.id}>
                <td>{l.nombre}</td>
                <td style={muted}>{l.marcas.length ? l.marcas.join(", ") : "Solo gastos cargados a mano"}</td>
                <td className="num">{fmtMoney(l.monto)}</td>
                <td className="num">{fmtMoney(l.ejecutado)}</td>
                <td className="num" style={muted}>{l.aMano ? fmtMoney(l.aMano) : "—"}</td>
                <td className="num">{fmtPct(l.pct)}</td>
                <td className="num" style={l.saldo < 0 ? { color: "var(--status-critical, #c0392b)" } : undefined}>
                  {fmtMoney(l.saldo)}
                </td>
              </tr>
            ))}
            <tr>
              <td>
                <b>Total</b>
              </td>
              <td></td>
              <td className="num">
                <b>{fmtMoney(totalMonto)}</b>
              </td>
              <td className="num">
                <b>{ej ? fmtMoney(totalEjec) : "—"}</b>
              </td>
              <td className="num" style={muted}>
                {ej && totalMano ? fmtMoney(totalMano) : "—"}
              </td>
              <td className="num">
                <b>{ej && totalMonto > 0 ? fmtPct((totalEjec / totalMonto) * 100) : "—"}</b>
              </td>
              <td className="num">
                <b>{ej ? fmtMoney(totalMonto - totalEjec) : "—"}</b>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {ej && ej.sinAsignar > 0 && (
        <div style={{ ...muted, fontSize: 12, marginTop: 8 }}>
          {fmtMoney(ej.sinAsignar)} de gasto no entra en ninguna línea (campañas multimarca, sin clasificar o de una marca que ninguna línea tiene). Por eso el total ejecutado de las líneas puede ser menor al gasto del período.
        </div>
      )}
      {p.updatedAt && (
        <div style={{ ...muted, fontSize: 11.5, marginTop: 8 }}>
          Último cambio: {fmtDateTime(p.updatedAt)} · {p.updatedBy}
          {data.audit.length > 1 ? ` · ${data.audit.length} cambios en total` : ""}
        </div>
      )}
    </section>
  );
}

function Editor({ inicial, puedeGuardar, onCancelar, onGuardado }: { inicial: PresupuestoAnual | null; puedeGuardar: boolean; onCancelar?: () => void; onGuardado: () => void }) {
  const [inicio, setInicio] = useState(inicial?.inicio ?? "");
  const [lineas, setLineas] = useState<Linea[]>(inicial?.lineas ?? [{ id: "l1", nombre: "", monto: 0, marcas: [] }]);
  const [guardando, setGuardando] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const cambiar = (i: number, patch: Partial<Linea>) => setLineas((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const cambiarMeta = (i: number, k: "impresiones" | "alcance" | "cpm", v: string) =>
    setLineas((ls) => ls.map((l, j) => (j === i ? { ...l, metas: { ...l.metas, [k]: v === "" ? undefined : Number(v) } } : l)));
  const marcaEn = (i: number, m: string) =>
    cambiar(i, { marcas: lineas[i].marcas.includes(m) ? lineas[i].marcas.filter((x) => x !== m) : [...lineas[i].marcas, m] });

  async function guardar() {
    setGuardando(true);
    setErr(null);
    try {
      await fetchJson("/api/cuentas", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ inicio, lineas }) });
      onGuardado();
    } catch (e) {
      setErr(clean(e));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>{inicial ? "Editar presupuesto del año" : "Cargar el presupuesto del año"}</h2>
          <div className="card-sub">
            Una línea por rubro (por ejemplo EPA!, Torpedo, Conversión, Activaciones). Tildá las marcas cuyo gasto cuenta en cada línea; una línea sin marcas (shooting, activaciones) se alimenta solo con los gastos que cargues a mano más abajo.
            Una marca tildada en dos líneas solo cuenta en la primera. Si el plan de medios tiene metas (impresiones, alcance, CPM), cargalas: Pulso las compara con lo real.
          </div>
        </div>
      </div>
      <label style={{ fontSize: 12.5 }}>
        El plan empieza el <input type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
      </label>
      <div style={{ display: "grid", gap: 10, margin: "12px 0" }}>
        {lineas.map((l, i) => (
          <div key={l.id} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", borderBottom: "1px solid var(--border)", paddingBottom: 10 }}>
            <input placeholder="Nombre de la línea" value={l.nombre} onChange={(e) => cambiar(i, { nombre: e.target.value })} style={{ width: 190 }} />
            <input type="number" min={0} placeholder="Monto en pesos" value={l.monto || ""} onChange={(e) => cambiar(i, { monto: Number(e.target.value) })} style={{ width: 150 }} />
            {MARCAS_CONOCIDAS.map((m) => (
              <label key={m} style={{ fontSize: 12.5 }}>
                <input type="checkbox" checked={l.marcas.includes(m)} onChange={() => marcaEn(i, m)} /> {m}
              </label>
            ))}
            {lineas.length > 1 && (
              <button className="btn" onClick={() => setLineas((ls) => ls.filter((_, j) => j !== i))}>
                Quitar
              </button>
            )}
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", width: "100%", fontSize: 12.5 }}>
              <span style={muted}>Metas del plan (opcional):</span>
              <input type="number" min={0} placeholder="Impresiones" value={l.metas?.impresiones || ""} onChange={(e) => cambiarMeta(i, "impresiones", e.target.value)} style={{ width: 130 }} />
              <input type="number" min={0} placeholder="Alcance" value={l.metas?.alcance || ""} onChange={(e) => cambiarMeta(i, "alcance", e.target.value)} style={{ width: 120 }} />
              <input type="number" min={0} placeholder="CPM de referencia" value={l.metas?.cpm || ""} onChange={(e) => cambiarMeta(i, "cpm", e.target.value)} style={{ width: 150 }} />
            </div>
          </div>
        ))}
        <div>
          <button className="btn" disabled={lineas.length >= 20} onClick={() => setLineas((ls) => [...ls, { id: `l${Date.now() % 100000}`, nombre: "", monto: 0, marcas: [] }])}>
            + Agregar línea
          </button>
        </div>
      </div>
      {err && <div className="alert-form-error">{err}</div>}
      {!puedeGuardar && <div className="alert-form-error">No se puede guardar: falta conectar Upstash Redis.</div>}
      <div className="alert-actions">
        <button className="btn primary" disabled={guardando || !puedeGuardar || !inicio} onClick={guardar}>
          {guardando ? "Guardando…" : "Guardar presupuesto"}
        </button>
        {onCancelar && (
          <button className="btn" disabled={guardando} onClick={onCancelar}>
            Cancelar
          </button>
        )}
      </div>
    </section>
  );
}

const hoy = () => new Date().toLocaleDateString("en-CA", { timeZone: TZ });

interface Formulario {
  id?: string;
  fecha: string;
  lineaId: string;
  categoria: string;
  detalle: string;
  campana: string;
  monto: string;
}

function GastosCard({ data, onCambio }: { data: Respuesta; onCambio: () => void }) {
  const p = data.presupuesto!;
  const vacio: Formulario = { fecha: hoy(), lineaId: p.lineas.find((l) => l.marcas.length === 0)?.id ?? p.lineas[0].id, categoria: "UGC", detalle: "", campana: "", monto: "" };
  const [f, setF] = useState<Formulario>(vacio);
  const [abierto, setAbierto] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const nombreLinea = (id: string) => p.lineas.find((l) => l.id === id)?.nombre ?? "(línea quitada)";
  const total = data.gastos.reduce((s, g) => s + g.monto, 0);

  async function enviar() {
    setTrabajando(true);
    setErr(null);
    try {
      const body = { ...f, monto: Number(f.monto) };
      await fetchJson("/api/cuentas/gastos", { method: f.id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      setAbierto(false);
      setF(vacio);
      onCambio();
    } catch (e) {
      setErr(clean(e));
    } finally {
      setTrabajando(false);
    }
  }

  async function borrar(g: GastoManual) {
    if (!window.confirm(`¿Borrar «${g.detalle}» por ${fmtMoney(g.monto)}? Queda registrado en la auditoría.`)) return;
    setTrabajando(true);
    setErr(null);
    try {
      await fetchJson(`/api/cuentas/gastos?id=${encodeURIComponent(g.id)}`, { method: "DELETE" });
      onCambio();
    } catch (e) {
      setErr(clean(e));
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Gastos fuera de las plataformas: {fmtMoney(total)}</h2>
          <div className="card-sub">
            Pagos a creadores (UGC), envíos, shooting y todo lo que no sale de Meta. Cada gasto cuenta contra una línea del presupuesto. Acá se ven los del período elegido arriba.
          </div>
        </div>
        {!abierto && (
          <button
            className="btn"
            disabled={!data.configured}
            onClick={() => {
              setF(vacio);
              setAbierto(true);
            }}
          >
            + Cargar gasto
          </button>
        )}
      </div>

      {abierto && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
          <input type="date" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} />
          <select value={f.lineaId} onChange={(e) => setF({ ...f, lineaId: e.target.value })}>
            {p.lineas.map((l) => (
              <option key={l.id} value={l.id}>
                {l.nombre}
              </option>
            ))}
          </select>
          <select value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })}>
            {CATEGORIAS_GASTO.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <input placeholder="Qué se pagó (ej. Pago UGC - cafeyroma)" value={f.detalle} onChange={(e) => setF({ ...f, detalle: e.target.value })} style={{ width: 260 }} />
          <input placeholder="Campaña (opcional)" value={f.campana} onChange={(e) => setF({ ...f, campana: e.target.value })} style={{ width: 170 }} />
          <input type="number" min={0} placeholder="Monto en pesos" value={f.monto} onChange={(e) => setF({ ...f, monto: e.target.value })} style={{ width: 140 }} />
          <button className="btn primary" disabled={trabajando || !f.detalle.trim() || !(Number(f.monto) > 0)} onClick={enviar}>
            {trabajando ? "Guardando…" : f.id ? "Guardar cambio" : "Guardar gasto"}
          </button>
          <button className="btn" disabled={trabajando} onClick={() => setAbierto(false)}>
            Cancelar
          </button>
        </div>
      )}
      {err && <div className="alert-form-error">{err}</div>}

      {data.gastos.length === 0 ? (
        <div style={{ ...muted, fontSize: 12.5 }}>No hay gastos cargados en este período.</div>
      ) : (
        <>
          <div className="table-scroll-x">
            <table className="datatable">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Detalle</th>
                  <th>Categoría</th>
                  <th>Campaña</th>
                  <th>Línea</th>
                  <th className="num">Monto</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.gastos.map((g) => (
                  <tr key={g.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{fmtDay(g.fecha)}</td>
                    <td>{g.detalle}</td>
                    <td>{g.categoria}</td>
                    <td style={muted}>{g.campana || "—"}</td>
                    <td>{nombreLinea(g.lineaId)}</td>
                    <td className="num">{fmtMoney(g.monto)}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <button
                        className="btn"
                        disabled={trabajando}
                        onClick={() => {
                          setF({ id: g.id, fecha: g.fecha, lineaId: g.lineaId, categoria: g.categoria, detalle: g.detalle, campana: g.campana, monto: String(g.monto) });
                          setAbierto(true);
                        }}
                      >
                        Editar
                      </button>{" "}
                      <button className="btn" disabled={trabajando} onClick={() => borrar(g)}>
                        Borrar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.gastosPorCampana.some((c) => c.campana !== "Sin campaña") && (
            <div style={{ ...muted, fontSize: 12.5, marginTop: 10 }}>Por campaña: {data.gastosPorCampana.map((c) => `${c.campana} ${fmtMoney(c.monto)}`).join(" · ")}</div>
          )}
        </>
      )}
      {data.gastos.some((g) => !p.lineas.some((l) => l.id === g.lineaId)) && (
        <div style={{ ...muted, fontSize: 12, marginTop: 8 }}>Hay gastos de una línea que ya no existe en el presupuesto: no suman a ninguna línea. Editalos para pasarlos a otra.</div>
      )}
    </section>
  );
}

const nf = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 0 });

/** Metas del plan de medios contra lo que midieron las plataformas, por línea. */
function MetasCard({ lineas, periodo, inicio }: { lineas: LineaConEjecucion[]; periodo: { desde: string; hasta: string }; inicio?: string }) {
  const conMetas = lineas.filter((l) => l.metas && (l.metas.impresiones || l.metas.alcance || l.metas.cpm));
  if (conMetas.length === 0) return null;
  const filas = conMetas.flatMap((l) => {
    const m = l.metas!;
    const real = l.plataformas;
    const out: { clave: string; linea: string; metrica: string; meta: string; real: string; cumple: string; nota?: string }[] = [];
    if (m.impresiones) out.push({ clave: l.id + "i", linea: l.nombre, metrica: "Impresiones", meta: nf(m.impresiones), real: nf(real.impresiones), cumple: fmtPct((real.impresiones / m.impresiones) * 100) });
    if (m.alcance)
      out.push({ clave: l.id + "a", linea: l.nombre, metrica: "Alcance (aprox.)", meta: nf(m.alcance), real: nf(real.alcance), cumple: fmtPct((real.alcance / m.alcance) * 100), nota: "suma el alcance de cada campaña: una persona alcanzada por dos campañas cuenta dos veces" });
    if (m.cpm)
      out.push({
        clave: l.id + "c",
        linea: l.nombre,
        metrica: "CPM",
        meta: fmtMoney(m.cpm),
        real: real.cpm === null ? "—" : fmtMoney(real.cpm),
        cumple: real.cpm === null ? "—" : `${real.cpm <= m.cpm ? "" : "+"}${fmtPct(((real.cpm - m.cpm) / m.cpm) * 100)}`,
        nota: "menos es mejor: el porcentaje es cuánto se aleja de la referencia",
      });
    return out;
  });
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Metas del plan de medios</h2>
          <div className="card-sub">
            Lo que midió Meta para las marcas de cada línea contra lo que el plan esperaba, del {fmtDay(periodo.desde)} al {fmtDay(periodo.hasta)}.
            {inicio && periodo.desde !== inicio ? " Las metas son de todo el plan: para compararlas elegí «Todo el plan»." : ""}
          </div>
        </div>
      </div>
      <div className="table-scroll-x">
        <table className="datatable">
          <thead>
            <tr>
              <th>Línea</th>
              <th>Métrica</th>
              <th className="num">Meta del plan</th>
              <th className="num">Real</th>
              <th className="num">Cumplimiento</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.clave}>
                <td>{f.linea}</td>
                <td>
                  {f.metrica}
                  {f.nota && <div style={{ ...muted, fontSize: 11 }}>{f.nota}</div>}
                </td>
                <td className="num">{f.meta}</td>
                <td className="num">{f.real}</td>
                <td className="num">
                  <b>{f.cumple}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ ...muted, fontSize: 11.5, marginTop: 8 }}>El alcance de 3 o más contactos y la frecuencia única no se pueden calcular sumando campañas; por ahora no se comparan.</div>
    </section>
  );
}

interface OrganicoRespuesta {
  cuentas: CuentaOrganica[];
  posts: PostOrganico[];
  fuentes: { plataforma: "instagram" | "facebook" | "tiktok" | "youtube"; estado: "ok" | "sin_conectar" | "error"; conectarUrl?: string }[];
  pautaTiktok?: { accountId: string; accountName: string; gasto: number }[];
  warnings: string[];
  actualizadoEn: string;
}

const RED: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", youtube: "YouTube" };

const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Palabras de un nombre de cuenta que sirven para emparejar cuentas (3 letras o más, sin palabras comunes como tqn o ads). */
const palabrasDe = (t: string) =>
  norm(t)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !["tqn", "ads", "www", "com", "arg", "los", "las", "del"].includes(w));
const nPct = (a: number | null, b: number | null) => (a === null || b === null || b === 0 ? "—" : fmtPct((a / b) * 100));
const dato = (n: number | null) => (n === null ? "—" : fmtNum(n));

/** Porcentaje del orgánico sobre el total (orgánico + pauta), con una barra que lo muestra de un vistazo. */
function ShareBar({ parte, otra }: { parte: number | null; otra: number }) {
  if (parte === null) return <>—</>;
  const total = parte + otra;
  const pct = total > 0 ? (parte / total) * 100 : 0;
  return (
    <span className="org-share" title={`Orgánico ${fmtNum(parte)} · Pauta ${fmtNum(otra)}`}>
      <span className="org-share-bar" aria-hidden="true">
        <i style={{ width: `${pct}%` }} />
      </span>
      <b>{nPct(parte, total)}</b>
    </span>
  );
}

/** Orgánico de Instagram y Facebook del mismo período, para ver pauta y orgánico juntos. Datos: /api/cuentas/organico. */
function OrganicoCard({ desde, hasta, cliente, cuentaPaga, paga, tiktokCliente }: { tiktokCliente: number | null; desde: string; hasta: string; cliente: ClienteComunidad | null; cuentaPaga: string; paga: { gasto: number; impresiones: number; alcance: number } | null }) {
  const [d, setD] = useState<OrganicoRespuesta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [elegida, setElegida] = useState<string | null>(null);

  const cargar = useCallback(() => {
    setLoading(true);
    setError(null);
    fetchJson<OrganicoRespuesta>(`/api/cuentas/organico?${new URLSearchParams({ range: "custom", from: desde, to: hasta })}`)
      .then(setD)
      .catch((e) => setError(clean(e)))
      .finally(() => setLoading(false));
  }, [desde, hasta]);
  useEffect(cargar, [cargar]);

  // Con un cliente elegido, solo sus cuentas (por el nombre de la página, usuario o canal).
  const visibles = useMemo(() => (d ? (cliente ? d.cuentas.filter((c) => organicaEsDeCliente(c.nombre, cliente)) : d.cuentas) : []), [d, cliente]);
  // Cuenta orgánica por defecto: la que comparte una palabra con la cuenta de pauta; si no, la de más seguidores.
  const porDefecto = useMemo(() => {
    if (!visibles.length) return null;
    const palabras = palabrasDe(cuentaPaga);
    const par = visibles.find((c) => palabras.some((w) => norm(c.nombre).includes(w)));
    return (par ?? visibles[0]).plataforma + ":" + (par ?? visibles[0]).accountId;
  }, [visibles, cuentaPaga]);
  const clave = elegida && visibles.some((c) => c.plataforma + ":" + c.accountId === elegida) ? elegida : porDefecto;
  const cuenta = visibles.find((c) => c.plataforma + ":" + c.accountId === clave) ?? null;
  // Gasto de pauta que acompaña al orgánico: en Meta, la cuenta publicitaria elegida arriba; en TikTok, la(s) cuenta(s) de
  // TikTok Ads que comparten una palabra con el nombre de la cuenta orgánica (se muestra cuál, para poder corregirlo a ojo).
  const gastoTiktok = useMemo(() => {
    if (!cuenta || cuenta.plataforma !== "tiktok") return null;
    // Con un cliente elegido, la pauta es la de sus campañas (la cuenta de anuncios no se llama como la cuenta orgánica).
    if (cliente) return tiktokCliente ? { gasto: tiktokCliente, nombres: cliente.nombre } : null;
    const palabras = palabrasDe(cuenta.nombre);
    const pares = (d?.pautaTiktok ?? []).filter((a) => palabras.some((w) => norm(a.accountName).includes(w)));
    return pares.length ? { gasto: pares.reduce((t, a) => t + a.gasto, 0), nombres: pares.map((a) => a.accountName).join(", ") } : null;
  }, [cuenta, d, cliente, tiktokCliente]);
  const principales: [string, string][] = !cuenta
    ? []
    : cuenta.plataforma === "tiktok"
      ? [
          ["Likes", dato(cuenta.likes)],
          ["Guardados (favoritos)", dato(cuenta.guardados)],
          ["Compartidos", dato(cuenta.compartidos)],
          ["Seguidores", dato(cuenta.seguidores)],
          [gastoTiktok ? `Gasto en pauta (${gastoTiktok.nombres})` : "Gasto en pauta", gastoTiktok ? fmtMoney(gastoTiktok.gasto) : cliente && tiktokCliente === null ? "—" : "Sin pauta en TikTok Ads"],
        ]
      : cuenta.plataforma === "youtube"
        ? [
            ["Suscriptores", dato(cuenta.seguidores)],
            ["Likes", dato(cuenta.likes)],
            ["Compartidos", dato(cuenta.compartidos)],
            ["Guardados (en listas)", dato(cuenta.guardados)],
          ]
        : [
            [cuentaPaga ? `Gasto en pauta (${cuentaPaga})` : "Gasto en pauta", paga ? fmtMoney(paga.gasto) : "—"],
            ["Seguidores", dato(cuenta.seguidores)],
            [cuenta.plataforma === "instagram" ? "Impresiones (vistas)" : "Impresiones", dato(cuenta.vistas)],
            ["Alcance (suma diaria)", dato(cuenta.alcance)],
            [cuenta.plataforma === "instagram" ? "Clics en el enlace (toques del perfil)" : "Clics en enlaces de publicaciones", dato(cuenta.clicsEnlace)],
          ];
  const otras: [string, string][] = !cuenta
    ? []
    : [
        ...(cuenta.plataforma === "tiktok" || cuenta.plataforma === "youtube" ? [] : ([["Likes", dato(cuenta.likes)], ["Compartidos", dato(cuenta.compartidos)]] as [string, string][])),
        ...(cuenta.plataforma === "instagram" ? ([["Guardados", dato(cuenta.guardados)]] as [string, string][]) : []),
        [cuenta.plataforma === "youtube" ? "Suscriptores nuevos" : "Seguidores nuevos", dato(cuenta.seguidoresNuevos)],
        ...(cuenta.plataforma === "tiktok" ? ([["Alcance (suma diaria)", dato(cuenta.alcance)]] as [string, string][]) : []),
        ...(cuenta.plataforma === "tiktok" || cuenta.plataforma === "youtube" ? ([["Vistas", dato(cuenta.vistas)]] as [string, string][]) : []),
        ["Interacciones", dato(cuenta.interacciones)],
        ...(cuenta.alcance ? ([["Interacción / alcance", nPct(cuenta.interacciones, cuenta.alcance)]] as [string, string][]) : []),
        ["Publicaciones", fmtNum(cuenta.posts)],
      ];
  const posts = (d?.posts ?? []).filter((p) => cuenta && p.plataforma === cuenta.plataforma && p.accountId === cuenta.accountId).slice(0, 10);
  const maxInter = posts.reduce((m, p) => Math.max(m, p.interacciones ?? 0), 0);

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Orgánico: Instagram, Facebook, TikTok y YouTube</h2>
          <div className="card-sub">Lo que pasó sin pauta en el mismo período, para verlo junto a la pauta.</div>
          <div className="org-meta">
            Se actualiza cada 5 minutos. Meta consolida el alcance y las vistas con hasta un día de demora.
            {d?.actualizadoEn ? <b> Última consulta: {fmtDateTime(d.actualizadoEn)}</b> : null}
          </div>
        </div>
        <button className="btn" disabled={loading} onClick={cargar}>
          {loading ? "Consultando…" : "Actualizar"}
        </button>
      </div>

      {loading && !d && <LoadingPanel what="el orgánico de Instagram, Facebook, TikTok y YouTube" />}
      {error && <ErrorPanel what="el orgánico de Cuentas" detail={error} onRetry={cargar} />}
      {d?.warnings.map((w, i) => (
        <div key={i} className="mock-note">
          <span className="tq-arrow" style={{ color: "var(--status-warning)" }}>↘</span> <span>{w}</span>
        </div>
      ))}

      {d?.fuentes
        .filter((f) => f.estado === "sin_conectar")
        .map((f) => (
          <div key={f.plataforma} className="mock-note">
            <span className="tq-arrow" style={{ color: "var(--status-warning)" }}>↘</span>{" "}
            <span>
              <b>{RED[f.plataforma]} todavía no está conectado en Windsor.</b> Cuando alguien lo conecte, el orgánico aparece acá solo.
              {f.conectarUrl && (
                <>
                  {" "}
                  <a href={f.conectarUrl} target="_blank" rel="noopener noreferrer">
                    Conectar {RED[f.plataforma]} en Windsor
                  </a>
                </>
              )}
            </span>
          </div>
        ))}

      {d && d.cuentas.length === 0 && d.fuentes.some((f) => f.estado === "ok") && (
        <div style={{ ...muted, fontSize: 12.5 }}>Windsor no devolvió ninguna cuenta para este período en las redes que sí están conectadas.</div>
      )}
      {d && cliente && visibles.length === 0 && (
        <div style={{ ...muted, fontSize: 12.5 }}>
          Todavía no hay cuentas orgánicas de <b>{cliente.nombre}</b> entre las que devuelve Windsor. Se buscan por el nombre de la página, el usuario o el canal («{cliente.nombre}»). Si ya está conectada con otro nombre, avisá y se agrega.
        </div>
      )}

      {d && cuenta && (
        <>
          {visibles.length > 1 && visibles.length <= 8 ? (
            <div className="org-cuentas" role="group" aria-label="Cuenta orgánica">
              {visibles.map((c) => {
                const k = c.plataforma + ":" + c.accountId;
                return (
                  <button key={k} type="button" className="chip" aria-pressed={k === clave} onClick={() => setElegida(k)}>
                    <b>{RED[c.plataforma]}</b> · {c.nombre}
                  </button>
                );
              })}
            </div>
          ) : (
            <label style={{ fontSize: 12.5 }}>
              Cuenta{" "}
              <select value={clave ?? ""} onChange={(e) => setElegida(e.target.value)}>
                {visibles.map((c) => (
                  <option key={c.plataforma + c.accountId} value={c.plataforma + ":" + c.accountId}>
                    {RED[c.plataforma]} · {c.nombre}
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="org-seccion">Alcance y pauta</div>
          <div className="metric-grid org-grid">
            {principales.map(([t, v]) => (
              <div key={t} className="metric-tile">
                <div className="metric-label">{t}</div>
                <div className="metric-value">{v}</div>
              </div>
            ))}
          </div>
          <div className="org-seccion">Interacción</div>
          <div className="metric-grid org-grid org-grid-chica">
            {otras.map(([t, v]) => (
              <div key={t} className="metric-tile">
                <div className="metric-label">{t}</div>
                <div className="metric-value">{v}</div>
              </div>
            ))}
          </div>

          {paga && (cuenta.plataforma === "instagram" || cuenta.plataforma === "facebook") && (
            <div className="table-scroll-x" style={{ marginBottom: 14 }}>
              <table className="datatable">
                <thead>
                  <tr>
                    <th>Pauta + orgánico</th>
                    <th className="num">Pauta{cuentaPaga ? ` (${cuentaPaga})` : ""}</th>
                    <th className="num">Orgánico ({cuenta.nombre})</th>
                    <th className="num">Orgánico sobre el total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Alcance</td>
                    <td className="num">{fmtNum(paga.alcance)}</td>
                    <td className="num">{dato(cuenta.alcance)}</td>
                    <td className="num">
                      <ShareBar parte={cuenta.alcance} otra={paga.alcance} />
                    </td>
                  </tr>
                  <tr>
                    <td>Impresiones / vistas</td>
                    <td className="num">{fmtNum(paga.impresiones)}</td>
                    <td className="num">{dato(cuenta.vistas)}</td>
                    <td className="num">
                      <ShareBar parte={cuenta.vistas} otra={paga.impresiones} />
                    </td>
                  </tr>
                </tbody>
              </table>
              <div style={{ ...muted, fontSize: 11.5, marginTop: 6 }}>
                Es una comparación de orden de magnitud: el alcance de la pauta suma el de cada campaña y el orgánico el de cada día, así que una misma persona puede contarse más de una vez.
              </div>
            </div>
          )}

          {posts.length > 0 && (
            <div className="table-scroll-x">
              <table className="datatable org-posts">
                <thead>
                  <tr>
                    <th className="pos">#</th>
                    <th>Publicación</th>
                    <th>Fecha</th>
                    <th>Tipo</th>
                    <th className="num">Alcance</th>
                    <th className="num">Vistas</th>
                    <th className="num">Me gusta</th>
                    <th className="num">Comentarios</th>
                    <th className="num">Guardados</th>
                    <th className="num">Compartidos</th>
                    <th className="num">Interacciones</th>
                  </tr>
                </thead>
                <tbody>
                  {posts.map((p, i) => (
                    <tr key={p.plataforma + p.id} className={i === 0 ? "top" : undefined}>
                      <td className="pos">{i + 1}</td>
                      <td className="texto">
                        {p.url ? (
                          <a href={p.url} target="_blank" rel="noopener noreferrer" title={p.texto || undefined}>
                            {p.texto || "(sin texto)"}
                          </a>
                        ) : (
                          p.texto || "(sin texto)"
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>{p.fecha ? fmtDay(p.fecha) : "—"}</td>
                      <td>{p.tipo ? <span className="org-tipo">{p.tipo}</span> : "—"}</td>
                      <td className="num">{dato(p.alcance)}</td>
                      <td className="num">{dato(p.vistas)}</td>
                      <td className="num">{dato(p.likes)}</td>
                      <td className="num">{dato(p.comentarios)}</td>
                      <td className="num">{dato(p.guardados)}</td>
                      <td className="num">{dato(p.compartidos)}</td>
                      <td className="num inter">
                        <b>{dato(p.interacciones)}</b>
                        {p.interacciones !== null && maxInter > 0 && (
                          <span className="org-barra" aria-hidden="true">
                            <i style={{ width: `${Math.max(3, Math.round((p.interacciones / maxInter) * 100))}%` }} />
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ ...muted, fontSize: 11.5, marginTop: 6 }}>Las 10 publicaciones del período con más interacciones.</div>
            </div>
          )}
          {posts.length === 0 && <div style={{ ...muted, fontSize: 12.5 }}>Esta cuenta no tuvo publicaciones en el período.</div>}
        </>
      )}
    </section>
  );
}

/** Pauta de un cliente de comunidades: total del período y una fila por campaña (no siguen la convención de marca/ocasión de Froneri). */
function ClienteCard({ cliente, data }: { cliente: ClienteComunidad; data: Respuesta }) {
  const t = data.resumen?.total;
  const filas = data.campanasCliente ?? [];
  const suma = (lista: typeof filas, campo: "gasto" | "impresiones" | "resultados") => lista.reduce((a, f) => a + f[campo], 0);
  const meta = filas.filter((f) => f.plataforma === "Meta");
  const tiktok = filas.filter((f) => f.plataforma === "TikTok");
  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>
            Pauta de {cliente.nombre}: {fmtMoney(suma(filas, "gasto"))}
          </h2>
          <div className="card-sub">
            Meta {fmtMoney(suma(meta, "gasto"))} · TikTok {data.tiktokSinDato ? "sin dato" : fmtMoney(suma(tiktok, "gasto"))}.{" "}
            {fmtNum((t?.campanas ?? 0) + tiktok.length)} campañas · {fmtNum(suma(filas, "impresiones"))} impresiones · {fmtNum(suma(filas, "resultados"))} resultados.
            {cliente.campanas.length > 0 ? " La cuenta publicitaria se comparte con otras comunidades: se cuentan solo las campañas cuyo nombre lleva el de este cliente." : " Todas las campañas de la cuenta publicitaria son de este cliente."}
          </div>
        </div>
      </div>
      {filas.length === 0 ? (
        <div style={{ ...muted, fontSize: 12.5 }}>No hay campañas de {cliente.nombre} con gasto en este período.</div>
      ) : (
        <div className="table-scroll-x">
          <table className="datatable">
            <thead>
              <tr>
                <th>Campaña</th>
                <th>Plataforma</th>
                <th className="num">Gasto</th>
                <th className="num">Impresiones</th>
                <th className="num">Alcance</th>
                <th className="num">Clics</th>
                <th className="num">Resultados</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.plataforma + f.campaignId}>
                  <td style={{ maxWidth: 380 }}>{f.nombre}</td>
                  <td>{f.plataforma}</td>
                  <td className="num">{fmtMoney(f.gasto)}</td>
                  <td className="num">{fmtNum(f.impresiones)}</td>
                  <td className="num">{fmtNum(f.alcance)}</td>
                  <td className="num">{fmtNum(f.clics)}</td>
                  <td className="num">{fmtNum(f.resultados)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div style={{ ...muted, fontSize: 11.5, marginTop: 6 }}>El alcance no se puede sumar entre campañas sin repetir personas: el total es orientativo.</div>
        </div>
      )}
    </section>
  );
}
