"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchJson } from "@/lib/clientFetch";
import { ErrorPanel, LoadingPanel } from "./StatusUI";
import type { Creatividad } from "@/lib/creatividades";

/**
 * Análisis de creatividades de Meta: una fila por anuncio, con la miniatura, el conjunto de anuncios y sus resultados.
 * Se usa en Cuentas (ruta /api/cuentas/creatividades) y en Medios → Anuncios (ruta /api/ads/creatividades): cada una con el permiso de su pantalla.
 */

type Clave = "spend" | "valorCompras" | "compras" | "roas" | "ctr" | "cpc" | "frecuencia";
const POR_PAGINA = 15;

const ARS = (n: number) => n.toLocaleString("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 });
const ARS2 = (n: number) => n.toLocaleString("es-AR", { style: "currency", currency: "ARS", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const NUM = (n: number) => n.toLocaleString("es-AR", { maximumFractionDigits: 0 });
const DEC = (n: number, d = 2) => n.toLocaleString("es-AR", { minimumFractionDigits: d, maximumFractionDigits: d });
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
  const [orden, setOrden] = useState<{ clave: Clave; asc: boolean }>({ clave: "spend", asc: false });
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

  const conCompras = !!items?.some((c) => (c.compras ?? 0) > 0 || (c.valorCompras ?? 0) > 0);

  const ordenadas = useMemo(() => {
    const valor = (c: Creatividad) => (c[orden.clave] as number | undefined) ?? -1;
    return [...(items ?? [])].sort((a, b) => (orden.asc ? valor(a) - valor(b) : valor(b) - valor(a)));
  }, [items, orden]);
  const visibles = verTodas ? ordenadas : ordenadas.slice(0, POR_PAGINA);

  const total = useMemo(() => {
    const t = { spend: 0, impressions: 0, clicks: 0, compras: 0, valor: 0 };
    for (const c of items ?? []) {
      t.spend += c.spend;
      t.impressions += c.impressions;
      t.clicks += c.clicks;
      t.compras += c.compras ?? 0;
      t.valor += c.valorCompras ?? 0;
    }
    return { ...t, ctr: t.impressions > 0 ? (t.clicks / t.impressions) * 100 : 0, cpc: t.clicks > 0 ? t.spend / t.clicks : 0, roas: t.valor > 0 && t.spend > 0 ? t.valor / t.spend : undefined };
  }, [items]);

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
          <div className="card-sub">Cada anuncio con su creatividad, el conjunto al que pertenece y sus resultados del período. Solo anuncios con gasto.</div>
        </div>
        <button className="btn" disabled={loading} onClick={cargar}>
          {loading ? "Consultando…" : iniciada ? "Actualizar" : "Cargar"}
        </button>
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

      {items && items.length === 0 && !error && <div style={{ color: "var(--text-muted)", fontSize: 12.5 }}>Ninguna creatividad con gasto en este período.</div>}

      {items && items.length > 0 && (
        <>
          <div className="table-scroll-x">
            <table className="datatable crea-table">
              <thead>
                <tr>
                  <th className="crea-th-img">Creatividad</th>
                  <th>Anuncio</th>
                  <th>Conjunto de anuncios</th>
                  {th("spend", "Gasto", "t-gasto")}
                  {conCompras && th("valorCompras", "Valor de compras", "t-valor")}
                  {conCompras && th("compras", "Compras web", "t-compras")}
                  {conCompras && th("roas", "ROAS", "t-roas")}
                  {th("ctr", "CTR", "t-ctr")}
                  {th("cpc", "CPC", "t-cpc")}
                  {th("frecuencia", "Frecuencia", "t-frec")}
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
                      </td>
                      <td className="crea-conjunto" title={c.adsetName}>{c.adsetName || "—"}</td>
                      <td className="num t-gasto">{ARS(c.spend)}</td>
                      {conCompras && <td className="num t-valor">{c.valorCompras === undefined ? "—" : ARS(c.valorCompras)}</td>}
                      {conCompras && <td className="num t-compras">{c.compras === undefined ? "—" : NUM(c.compras)}</td>}
                      {conCompras && <td className="num t-roas">{c.roas === undefined ? "—" : DEC(c.roas)}</td>}
                      <td className="num t-ctr">{DEC(c.ctr)} %</td>
                      <td className="num t-cpc">{c.clicks > 0 ? ARS2(c.cpc) : "—"}</td>
                      <td className="num t-frec">{c.frecuencia > 0 ? DEC(c.frecuencia) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}>
                    <b>Total de {items.length} creatividad{items.length === 1 ? "" : "es"}</b>
                  </td>
                  <td className="num t-gasto"><b>{ARS(total.spend)}</b></td>
                  {conCompras && <td className="num t-valor"><b>{ARS(total.valor)}</b></td>}
                  {conCompras && <td className="num t-compras"><b>{NUM(total.compras)}</b></td>}
                  {conCompras && <td className="num t-roas"><b>{total.roas === undefined ? "—" : DEC(total.roas)}</b></td>}
                  <td className="num t-ctr"><b>{DEC(total.ctr)} %</b></td>
                  <td className="num t-cpc"><b>{total.clicks > 0 ? ARS2(total.cpc) : "—"}</b></td>
                  <td className="num t-frec">—</td>
                </tr>
              </tfoot>
            </table>
          </div>
          {items.length > POR_PAGINA && (
            <button type="button" className="btn" style={{ marginTop: 10 }} onClick={() => setVerTodas((v) => !v)}>
              {verTodas ? "Ver menos" : `Ver las ${items.length} creatividades`}
            </button>
          )}
          <div className="crea-nota">
            {conCompras
              ? "Compras web: compras registradas por el pixel en el sitio. Valor de compras: valor de todas las compras atribuidas. ROAS = valor de compras ÷ gasto. "
              : "Sin compras registradas en este período: las columnas de compras y ROAS aparecen solo cuando hay. "}
            La frecuencia es la del período entero (impresiones por persona alcanzada).
          </div>
        </>
      )}
    </section>
  );
}
