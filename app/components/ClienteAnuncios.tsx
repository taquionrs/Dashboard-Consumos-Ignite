"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ClienteComunidad } from "@/lib/clientesComunidades";
import { ORDENES, anunciosDeCliente, nombreCorto, rankear, resumirAnuncios, type OrdenRanking } from "@/lib/clienteAnunciosCore";
import { fetchJson } from "@/lib/clientFetch";
import type { AdRow, AdsResponse } from "@/lib/types";
import { ErrorPanel, LoadingPanel } from "./StatusUI";

/**
 * Pestaña de un cliente/comunidad en Cuentas: resumen de las métricas por anuncio (las mismas de Medios → Anuncios)
 * y sus mejores y peores anuncios. Datos: /api/ads (Meta), filtrados por cuenta publicitaria y nombre de campaña.
 */

const muted = { color: "var(--text-muted)" } as const;
const fmtMoney = (n: number) => "$" + Math.round(n).toLocaleString("es-AR");
const fmtNum = (n: number) => Math.round(n).toLocaleString("es-AR");
// Costos (CPC, CPM, costo por seguidor/resultado): siempre con 2 decimales.
const fmtCosto = (n: number | null) => (n === null ? "—" : "$" + n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const fmtPct = (n: number | null) => (n === null ? "—" : `${n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`);
const costoUnidad = (spend: number, units: number | undefined) => (units && units > 0 ? spend / units : null);

export default function ClienteAnuncios({ cliente, desde, hasta }: { cliente: ClienteComunidad; desde: string; hasta: string }) {
  const [ads, setAds] = useState<AdRow[] | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [orden, setOrden] = useState<OrdenRanking>("ctr");

  const cargar = useCallback(() => {
    setLoading(true);
    setError(null);
    const q = new URLSearchParams({ platform: "meta", range: "custom", from: desde, to: hasta });
    fetchJson<AdsResponse>(`/api/ads?${q}`)
      .then((r) => {
        setAds(r.ads ?? []);
        setWarnings(r.warnings ?? []);
      })
      .catch((err) => setError(String(err?.message || err).replace(/^HTTP \d+ — /, "")))
      .finally(() => setLoading(false));
  }, [desde, hasta]);
  useEffect(cargar, [cargar]);

  const propios = useMemo(() => (ads ? anunciosDeCliente(ads, cliente) : []), [ads, cliente]);
  const resumen = useMemo(() => resumirAnuncios(propios), [propios]);
  const ranking = useMemo(() => rankear(propios, orden), [propios, orden]);
  const criterio = ORDENES.find((o) => o.key === orden)!.criterio;

  if (loading) return <LoadingPanel what={`los anuncios de ${cliente.nombre}`} />;
  if (error) return <ErrorPanel what={`los anuncios de ${cliente.nombre}`} detail={error} onRetry={cargar} />;

  // «Resultados» sale del objetivo de cada campaña (compras, leads...): las campañas de interacción o tráfico no tienen, y un 0 ahí confunde.
  const tarjetas: [string, string][] = [
    ["Gasto", fmtMoney(resumen.gasto)],
    ["Impresiones", fmtNum(resumen.impresiones)],
    ["Clics", fmtNum(resumen.clics)],
    ["CTR", fmtPct(resumen.ctr)],
    ["CPC", fmtCosto(resumen.cpc)],
    ["CPM", fmtCosto(resumen.cpm)],
    ["Seguidores ganados", resumen.seguidores === null ? "—" : fmtNum(resumen.seguidores)],
    ["Costo por seguidor", fmtCosto(resumen.costoSeguidor)],
    ...(resumen.resultados > 0 ? ([["Resultados", fmtNum(resumen.resultados)], ["Costo por resultado", fmtCosto(resumen.costoResultado)]] as [string, string][]) : []),
  ];

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Anuncios de {cliente.nombre}</h2>
          <div className="card-sub">
            {fmtNum(resumen.anuncios)} anuncios de Meta en el período. Son las mismas métricas que se ven en cada anuncio de Medios → Anuncios.
            {cliente.campanas.length > 0 ? " Se cuentan solo los anuncios de campañas cuyo nombre lleva el de este cliente." : ""}
          </div>
        </div>
      </div>

      {warnings.map((w, i) => (
        <div key={i} className="mock-note">
          <span className="tq-arrow" style={{ color: "var(--status-warning)" }}>↘</span> <span>{w}</span>
        </div>
      ))}

      {propios.length === 0 ? (
        <div style={{ ...muted, fontSize: 12.5 }}>No hay anuncios de {cliente.nombre} con actividad en este período.</div>
      ) : (
        <>
          <div className="metric-grid">
            {tarjetas.map(([t, v]) => (
              <div key={t} className="metric-tile">
                <div className="metric-label">{t}</div>
                <div className="metric-value">{v}</div>
              </div>
            ))}
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 6 }}>
            <span style={{ ...muted, fontSize: 12.5 }}>Mejores y peores anuncios por:</span>
            {ORDENES.map((o) => (
              <button key={o.key} className="chip" aria-pressed={orden === o.key} onClick={() => setOrden(o.key)}>
                {o.label}
              </button>
            ))}
          </div>
          <div style={{ ...muted, fontSize: 12, marginBottom: 14 }}>{criterio}</div>

          {ranking.elegibles === 0 ? (
            <div style={{ ...muted, fontSize: 12.5 }}>Ningún anuncio llega al mínimo para este ranking en el período.</div>
          ) : (
            <div style={{ display: "grid", gap: 22 }}>
              <Ranking titulo="🏆 Los mejores" ads={ranking.mejores} />
              <Ranking titulo="🔻 Los peores" ads={ranking.peores} vacio="Hay muy pocos anuncios para armar esta lista." />
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Ranking({ titulo, ads, vacio }: { titulo: string; ads: AdRow[]; vacio?: string }) {
  return (
    <div>
      <h3 style={{ fontSize: 14, margin: "0 0 6px" }}>{titulo}</h3>
      {ads.length === 0 ? (
        <div style={{ ...muted, fontSize: 12.5 }}>{vacio ?? "—"}</div>
      ) : (
        <div className="table-scroll-x">
          <table className="datatable ranking">
            <thead>
              <tr>
                <th>#</th>
                <th>Anuncio</th>
                <th className="num">Gasto</th>
                <th className="num">CTR</th>
                <th className="num">CPC</th>
                <th className="num">Seguidores</th>
                <th className="num">Costo por seguidor</th>
              </tr>
            </thead>
            <tbody>
              {ads.map((a, i) => (
                <tr key={a.adId}>
                  <td className="pos">{i + 1}</td>
                  <td className="nombre" title={a.adName}>
                    <div style={{ fontWeight: 600 }}>{nombreCorto(a.adName, a.campaignName)}</div>
                    <div style={{ ...muted, fontSize: 11.5, marginTop: 2 }}>{a.campaignName}</div>
                  </td>
                  <td className="num">{fmtMoney(a.spend)}</td>
                  <td className="num">{a.impressions > 0 ? fmtPct((a.clicks / a.impressions) * 100) : "—"}</td>
                  <td className="num">{fmtCosto(costoUnidad(a.spend, a.clicks))}</td>
                  <td className="num">{a.followers === undefined ? "—" : fmtNum(a.followers)}</td>
                  <td className="num">{fmtCosto(costoUnidad(a.spend, a.followers))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
