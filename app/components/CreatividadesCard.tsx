"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchJson } from "@/lib/clientFetch";
import { ErrorPanel, LoadingPanel } from "./StatusUI";
import { diagnosticoVideo, HOLD_CORTE, HOOK_CORTE, type Creatividad } from "@/lib/creatividades";

/**
 * Análisis de creatividades de Meta: una fila por anuncio, con la miniatura, el conjunto de anuncios y sus resultados.
 * Se usa en Cuentas (ruta /api/cuentas/creatividades) y en Medios → Anuncios (ruta /api/ads/creatividades): cada una con el permiso de su pantalla.
 */

type Clave = "creadaEl" | "spend" | "valorCompras" | "compras" | "roas" | "ctr" | "cpc" | "frecuencia" | "hook" | "hold";
const POR_PAGINA = 15;

const ARS = (n: number) => n.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
const ARS2 = (n: number) => n.toLocaleString("es-AR", { style: "currency", currency: "ARS", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const NUM = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 0 });
const DEC = (n: number, d = 2) => n.toLocaleString("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtFecha = (iso: string) => new Date(iso).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "numeric", month: "short", year: "numeric" });
const clean = (err: any) => String(err?.message || err).replace(/^HTTP \d+ — /, "");

export default function CreatividadesCard({
  ruta,
  rangeQs,
  cuenta,
  cliente,
  titulo = "Análisis de creatividades",
  sufijo = ": Meta",
  publico = false,
  cargarAlAbrir = true,
}: {
  /** "/api/cuentas/creatividades" (Cuentas) o "/api/ads/creatividades" (Medios → Anuncios). */
  ruta: string;
  /** Período, como lo arman las pantallas: `range=month` o `range=custom&from=…&to=…`. */
  rangeQs: string;
  /** Solo esta cuenta publicitaria (id). */
  cuenta?: string | null;
  /** Solo las campañas de este cliente de comunidades (id). */
  cliente?: string | null;
  titulo?: string;
  /** Lo que va después del título (por defecto «: Meta»). */
  sufijo?: string;
  /** Vista para el cliente (link compartido): errores y carga en versión simple, sin detalles internos ni datos de contacto de soporte. */
  publico?: boolean;
  /** false = no consulta hasta que la persona toque «Cargar» (para períodos largos, que Windsor tarda mucho en traer). */
  cargarAlAbrir?: boolean;
}) {
  const [iniciada, setIniciada] = useState(cargarAlAbrir);
  const [items, setItems] = useState<Creatividad[] | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(cargarAlAbrir);
  // Por defecto, los anuncios más nuevos (fecha de implementación) primero.
  const [orden, setOrden] = useState<{ clave: Clave; asc: boolean }>({ clave: "creadaEl", asc: false });
  // Solo anuncios activos (entregando ahora). Arranca siempre encendido, no se recuerda.
  const [soloActivas, setSoloActivas] = useState(true);
  const [verTodas, setVerTodas] = useState(false);
  const [rotas, setRotas] = useState<Set<string>>(new Set());

  const url = useMemo(() => {
    const q = new URLSearchParams(rangeQs);
    if (cliente) q.set("cliente", cliente);
    else if (cuenta) q.set("cuenta", cuenta);
    return `${ruta}?${q}`;
  }, [ruta, rangeQs, cuenta, cliente]);

  const cargar = useCallback(() => {
    setIniciada(true);
    setLoading(true);
    setError(null);
    fetchJson<{ items: Creatividad[]; warnings?: string[] }>(url)
      .then((d) => {
        setItems(d.items);
        setAvisos(d.warnings ?? []);
      })
      .catch((e) => setError(clean(e)))
      .finally(() => setLoading(false));
  }, [url]);
  useEffect(() => {
    if (cargarAlAbrir) cargar();
    else {
      setItems(null);
      setIniciada(false);
      setLoading(false);
    }
  }, [cargar, cargarAlAbrir]);

  // Si Windsor no informó el estado de ningún anuncio, no hay con qué filtrar y se muestran todos.
  const hayEstado = !!items?.some((c) => c.activa !== undefined);
  const filtrarActivas = soloActivas && hayEstado;
  const lista = useMemo(() => (filtrarActivas ? (items ?? []).filter((c) => c.activa) : (items ?? [])), [items, filtrarActivas]);

  const conCompras = !!lista.some((c) => (c.compras ?? 0) > 0 || (c.valorCompras ?? 0) > 0);
  // Hook y hold son análisis interno: no se muestran en el link del cliente (publico) y solo aparecen si hay videos.
  const conVideo = !publico && lista.some((c) => c.hook !== undefined);

  const ordenadas = useMemo(() => {
    const valor = (c: Creatividad) => (orden.clave === "creadaEl" ? (c.creadaEl ? Date.parse(c.creadaEl) : -1) : ((c[orden.clave] as number | undefined) ?? -1));
    return [...lista].sort((a, b) => (orden.asc ? valor(a) - valor(b) : valor(b) - valor(a)));
  }, [lista, orden]);
  const visibles = verTodas ? ordenadas : ordenadas.slice(0, POR_PAGINA);

  const total = useMemo(() => {
    const t = { spend: 0, impressions: 0, clicks: 0, compras: 0, valor: 0, impVideo: 0, plays: 0, thru: 0 };
    for (const c of lista) {
      t.spend += c.spend;
      t.impressions += c.impressions;
      t.clicks += c.clicks;
      t.compras += c.compras ?? 0;
      t.valor += c.valorCompras ?? 0;
      if (c.plays3s) {
        t.impVideo += c.impressions;
        t.plays += c.plays3s;
        t.thru += c.thruplays ?? 0;
      }
    }
    return { ...t, hook: t.impVideo > 0 ? (t.plays / t.impVideo) * 100 : undefined, hold: t.plays > 0 ? (t.thru / t.plays) * 100 : undefined, ctr: t.impressions > 0 ? (t.clicks / t.impressions) * 100 : 0, cpc: t.clicks > 0 ? t.spend / t.clicks : 0, roas: t.valor > 0 && t.spend > 0 ? t.valor / t.spend : undefined };
  }, [lista]);

  const th = (k: Clave, children: React.ReactNode, tinte: string) => (
    <th key={k} className={`num crea-th ${tinte}`} aria-sort={orden.clave === k ? (orden.asc ? "ascending" : "descending") : "none"}>
      <button type="button" className="crea-orden" onClick={() => setOrden((o) => (o.clave === k ? { clave: k, asc: !o.asc } : { clave: k, asc: false }))}>
        {children}
        <span aria-hidden="true">{orden.clave === k ? (orden.asc ? " ▲" : " ▼") : ""}</span>
      </button>
    </th>
  );

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>{titulo}{sufijo}</h2>
          <div className="card-sub">Cada anuncio con su creatividad, el conjunto al que pertenece y sus resultados del período. Solo anuncios con gasto, los más nuevos primero.</div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
          <button className="toggle-chip" aria-pressed={soloActivas} onClick={() => setSoloActivas((v) => !v)} title="Muestra solo los anuncios activos, los que están entregando ahora">
            <span className="toggle-track">
              <span className="toggle-knob" />
            </span>
            Solo con actividad
          </button>
          <button className="btn" disabled={loading} onClick={cargar}>
            {loading ? "Consultando…" : iniciada ? "Actualizar" : "Cargar"}
          </button>
        </div>
      </div>

      {!iniciada && !loading && (
        <div style={{ color: "var(--text-muted)", fontSize: 12.5 }}>
          El período elegido es largo y Windsor tarda en traer las creatividades. Tocá <b>Cargar</b> cuando las quieras ver, o elegí «Este mes» o «Últimos 28 días».
        </div>
      )}

      {loading && !items && (publico ? <div style={{ color: "var(--text-muted)", fontSize: 13 }}>Cargando…</div> : <LoadingPanel what="las creatividades de Meta" />)}
      {error && !publico && <ErrorPanel what="las creatividades de Meta" detail={error} onRetry={cargar} />}
      {error && publico && (
        <div className="mock-note">
          <span className="tq-arrow" style={{ color: "var(--status-warning)" }}>↘</span> <span>{error}</span>
        </div>
      )}
      {!publico && avisos.map((w, i) => (
        <div key={i} className="mock-note">
          <span className="tq-arrow" style={{ color: "var(--status-warning)" }}>↘</span> <span>{w}</span>
        </div>
      ))}

      {items && lista.length === 0 && !error && (
        <div style={{ color: "var(--text-muted)", fontSize: 12.5 }}>
          {filtrarActivas && items.length > 0
            ? "Ningún anuncio activo con gasto en este período. Apagá «Solo con actividad» para ver también los que ya no entregan."
            : "Ninguna creatividad con gasto en este período."}
        </div>
      )}

      {items && lista.length > 0 && (
        <>
          <div className="table-scroll-x">
            <table className="datatable crea-table">
              <thead>
                <tr>
                  <th className="crea-th-img">Creatividad</th>
                  <th aria-sort={orden.clave === "creadaEl" ? (orden.asc ? "ascending" : "descending") : "none"}>
                    <button type="button" className="crea-orden" title="Ordenar por fecha de creación del anuncio" onClick={() => setOrden((o) => (o.clave === "creadaEl" ? { clave: "creadaEl", asc: !o.asc } : { clave: "creadaEl", asc: false }))}>
                      Anuncio
                      <span aria-hidden="true">{orden.clave === "creadaEl" ? (orden.asc ? " ▲" : " ▼") : ""}</span>
                    </button>
                  </th>
                  <th>Conjunto de anuncios</th>
                  {th("spend", "Gasto", "t-gasto")}
                  {conCompras && th("valorCompras", "Valor de compras", "t-valor")}
                  {conCompras && th("compras", "Compras web", "t-compras")}
                  {conCompras && th("roas", "ROAS", "t-roas")}
                  {th("ctr", "CTR", "t-ctr")}
                  {th("cpc", "CPC", "t-cpc")}
                  {th("frecuencia", "Frecuencia", "t-frec")}
                  {conVideo && th("hook", "Hook rate", "t-hook")}
                  {conVideo && th("hold", "Hold rate", "t-hold")}
                  {conVideo && <th>Qué hacer</th>}
                </tr>
              </thead>
              <tbody>
                {visibles.map((c) => {
                  const clave = c.accountId + ":" + c.adId;
                  const hayImg = !!c.thumbnailUrl && !rotas.has(clave);
                  return (
                    <tr key={clave}>
                      <td className="crea-img">
                        {hayImg ? (
                          <a href={c.thumbnailUrl} target="_blank" rel="noopener noreferrer" title="Ver la creatividad en grande">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={c.thumbnailUrl} alt="" loading="lazy" onError={() => setRotas((p) => new Set(p).add(clave))} />
                          </a>
                        ) : (
                          <span className="crea-sin-img">Sin imagen</span>
                        )}
                      </td>
                      <td className="crea-nombre">
                        <div title={c.adName}>{c.adName}</div>
                        <div className="crea-sub" title={c.campaignName}>{c.campaignName}</div>
                        {c.creadaEl && <div className="crea-sub">Creado el {fmtFecha(c.creadaEl)}</div>}
                      </td>
                      <td className="crea-conjunto" title={c.adsetName}>{c.adsetName || "—"}</td>
                      <td className="num t-gasto">{ARS(c.spend)}</td>
                      {conCompras && <td className="num t-valor">{c.valorCompras === undefined ? "—" : ARS(c.valorCompras)}</td>}
                      {conCompras && <td className="num t-compras">{c.compras === undefined ? "—" : NUM(c.compras)}</td>}
                      {conCompras && <td className="num t-roas">{c.roas === undefined ? "—" : DEC(c.roas)}</td>}
                      <td className="num t-ctr">{DEC(c.ctr)} %</td>
                      <td className="num t-cpc">{c.clicks > 0 ? ARS2(c.cpc) : "—"}</td>
                      <td className="num t-frec">{c.frecuencia > 0 ? DEC(c.frecuencia) : "—"}</td>
                      {conVideo && <td className="num t-hook">{c.hook === undefined ? "—" : `${DEC(c.hook, 1)} %`}</td>}
                      {conVideo && <td className="num t-hold">{c.hold === undefined ? "—" : `${DEC(c.hold, 1)} %`}</td>}
                      {conVideo && <td className="crea-diag">{diagnosticoVideo(c)?.texto ?? <span className="crea-sub">No es video</span>}</td>}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}>
                    <b>Total de {lista.length} creatividad{lista.length === 1 ? "" : "es"}</b>
                  </td>
                  <td className="num t-gasto"><b>{ARS(total.spend)}</b></td>
                  {conCompras && <td className="num t-valor"><b>{ARS(total.valor)}</b></td>}
                  {conCompras && <td className="num t-compras"><b>{NUM(total.compras)}</b></td>}
                  {conCompras && <td className="num t-roas"><b>{total.roas === undefined ? "—" : DEC(total.roas)}</b></td>}
                  <td className="num t-ctr"><b>{DEC(total.ctr)} %</b></td>
                  <td className="num t-cpc"><b>{total.clicks > 0 ? ARS2(total.cpc) : "—"}</b></td>
                  <td className="num t-frec">—</td>
                  {conVideo && <td className="num t-hook"><b>{total.hook === undefined ? "—" : `${DEC(total.hook, 1)} %`}</b></td>}
                  {conVideo && <td className="num t-hold"><b>{total.hold === undefined ? "—" : `${DEC(total.hold, 1)} %`}</b></td>}
                  {conVideo && <td />}
                </tr>
              </tfoot>
            </table>
          </div>
          {lista.length > POR_PAGINA && (
            <button type="button" className="btn" style={{ marginTop: 10 }} onClick={() => setVerTodas((v) => !v)}>
              {verTodas ? "Ver menos" : `Ver las ${lista.length} creatividades`}
            </button>
          )}
          <div className="crea-nota">
            {conCompras
              ? "Compras web: compras registradas por el pixel en el sitio. Valor de compras: valor de todas las compras atribuidas. ROAS = valor de compras ÷ gasto. "
              : "Sin compras registradas en este período: las columnas de compras y ROAS aparecen solo cuando hay. "}
            La frecuencia es la del período entero (impresiones por persona alcanzada).
            {conVideo && ` Hook rate = reproducciones de 3 s ÷ impresiones (la apertura). Hold rate = ThruPlays (15 s) ÷ reproducciones de 3 s (el desarrollo). Cortes de referencia: hook ${HOOK_CORTE} %, hold ${HOLD_CORTE} %. Solo videos.`}
          </div>
        </>
      )}
    </section>
  );
}
