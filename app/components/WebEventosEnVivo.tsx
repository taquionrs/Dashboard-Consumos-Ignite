"use client";
import { useEffect, useRef, useState } from "react";
import type { EventRow } from "@/lib/web/types";

const ETIQUETA: Record<string, string> = { pageview: "Visita", scroll: "Scroll", click: "Clic en red", post_click: "Clic en video", whatsapp_click: "Clic en WhatsApp", form_submit: "Envío de formulario", popup_view: "Pop-up mostrado", form_view: "Vio el formulario", form_start: "Empezó el formulario", grupo_wsp_click: "Entrar al grupo de WhatsApp", form_descartado: "Envío descartado (parecía un robot)", form_error: "Envío con error" };
const clave = (e: EventRow) => `${e.created_at}|${e.client}|${e.event}|${e.target ?? ""}|${e.visitor_id ?? ""}`;
const host = (u?: string | null) => { try { return u ? new URL(u).hostname.replace(/^www\./, "") : ""; } catch { return ""; } };
const origen = (e: EventRow) => e.utm_source || host(e.referrer) || "Directo";
const hora = (iso: string) => new Date(iso).toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", dateStyle: "short", timeStyle: "medium" });

/** Lista que se actualiza sola cada pocos segundos: arriba los eventos nuevos, resaltados un momento. */
export default function WebEventosEnVivo({ paginas }: { paginas: { slug: string; name: string }[] }) {
  const nombres = Object.fromEntries(paginas.map((p) => [p.slug, p.name]));
  const [landing, setLanding] = useState("");
  const [rows, setRows] = useState<EventRow[]>([]);
  const [nuevos, setNuevos] = useState<Set<string>>(new Set());
  const [pausa, setPausa] = useState(false);
  const [ultima, setUltima] = useState<Date | null>(null);
  const [error, setError] = useState("");
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const landingRef = useRef(landing);
  landingRef.current = landing;

  // Al cambiar de página se vuelve a pedir la lista completa (también al abrir la pantalla).
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const r = await fetch(`/api/web/eventos?landing=${landing}`, { cache: "no-store" });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
        if (vivo && landingRef.current === landing) { setRows(d.events); setUltima(new Date()); setError(""); }
      } catch (e) { if (vivo) setError(e instanceof Error ? e.message : "Sin conexión"); }
    })();
    return () => { vivo = false; };
  }, [landing]);

  useEffect(() => {
    if (pausa) return;
    const id = setInterval(async () => {
      const actual = landingRef.current;
      const desde = rowsRef.current[0]?.created_at;
      try {
        const r = await fetch(`/api/web/eventos?landing=${actual}${desde ? `&since=${encodeURIComponent(new Date(new Date(desde).getTime() - 1000).toISOString())}` : ""}`, { cache: "no-store" });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
        if (landingRef.current !== actual) return;
        setError(""); setUltima(new Date());
        const vistas = new Set(rowsRef.current.map(clave));
        const frescos: EventRow[] = (d.events as EventRow[]).filter((e) => !vistas.has(clave(e)));
        if (frescos.length === 0) return;
        setRows([...frescos, ...rowsRef.current].slice(0, 100));
        setNuevos(new Set(frescos.map(clave)));
        setTimeout(() => setNuevos(new Set()), 4000);
      } catch (e) { setError(e instanceof Error ? e.message : "Sin conexión"); }
    }, 4000);
    return () => clearInterval(id);
  }, [pausa]);

  return (
    <>
      <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap", alignItems: "center" }}>
        <select aria-label="Página" value={landing} onChange={(e) => setLanding(e.target.value)}>
          <option value="">Todas las páginas</option>
          {paginas.map((p) => <option key={p.slug} value={p.slug}>{p.name}</option>)}
        </select>
        <button className="btn" onClick={() => setPausa(!pausa)}>{pausa ? "Reanudar" : "Pausar"}</button>
        <span className="card-sub">{pausa ? "En pausa" : error ? "Sin conexión" : "● En vivo"} · se actualiza solo cada 4 segundos (hasta 100 eventos de los últimos 2 días, hora de Argentina){ultima ? ` · última revisión ${ultima.toLocaleTimeString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", hour12: false })}` : " · cargando…"}</span>
      </div>
      {error && <div className="card"><p className="card-sub">{error}</p></div>}
      <div className="card">
        <table className="datatable">
          <thead><tr><th>Hora</th><th>Página</th><th>Qué hizo</th><th>Dónde</th><th>Origen</th><th>Dispositivo</th><th>País</th><th>Test</th></tr></thead>
          <tbody>
            {rows.map((e) => (
              <tr key={clave(e)} style={nuevos.has(clave(e)) ? { background: "var(--surface-2)" } : undefined}>
                <td>{hora(e.created_at)}</td>
                <td>{nombres[e.client] ?? e.client}</td>
                <td>{ETIQUETA[e.event] ?? e.event}</td>
                <td>{e.target || "—"}</td>
                <td>{origen(e)}</td>
                <td>{e.device === "mobile" ? "Celular" : e.device === "desktop" ? "Computadora" : "—"}</td>
                <td>{e.country || "—"}</td>
                <td>{e.experiment ? `${e.experiment} · ${e.variant}` : "—"}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={8} className="card-sub">No hay eventos recientes.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
