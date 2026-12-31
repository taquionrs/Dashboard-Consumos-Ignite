"use client";
import "../web/links/links.css";
import { Fragment, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { UtmLink, UtmStatus } from "@/lib/web/types";
import { LANDING_NETWORKS, META_CAMPAIGN, PERFILES, PRESETS, SOURCE_NAME, STATUS_UTM, TIKTOK_CAMPAIGN, aamm, buildLinkFromUrl, buildMetaLink, buildTikTokLink, parseUrl, reviewOf, slugify } from "@/lib/web/utm";
import { actualizarLink, cargarPermanentes, eliminarLink, eliminarLinks, guardarLink } from "@/app/web/links/actions";

type L = { slug: string; name: string; url: string; urlsAnteriores?: string[] };
const STATUSES: UtmStatus[] = ["pending", "active", "paused", "ended"];
const fmtDate = (d?: string | null) => (d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "2-digit" }) : "—");

type Tipo = "perfil" | "organico" | "meta" | "tiktok_ads" | "google_ads" | "youtube_ads" | "influencer" | "email" | "qr";
const TIPOS: { id: Tipo; label: string; help: string }[] = [
  { id: "organico", label: "Orgánico", help: "Bio, historias, reels, descripciones" },
  { id: "meta", label: "Anuncio de Meta", help: "Instagram y Facebook Ads" },
  { id: "tiktok_ads", label: "Anuncio de TikTok Ads", help: "Campañas pagas en TikTok" },
  { id: "google_ads", label: "Anuncio de Google Ads", help: "Búsqueda y display" },
  { id: "youtube_ads", label: "Anuncio de YouTube", help: "Video pago, se carga en Google Ads" },
  { id: "influencer", label: "Influencer “UGC”", help: "Contenido de creadores" },
  { id: "email", label: "Email o newsletter", help: "Envíos por correo" },
  { id: "qr", label: "Código QR", help: "Cartelería y piezas impresas" },
];
const REDES_ORGANICO = ["instagram", "tiktok", "youtube", "facebook", "spotify", "linkedin", "whatsapp"];
const REDES_INFLUENCER = ["instagram", "tiktok", "youtube"];

/** El link, con cada etiqueta de un color para leerlo de un vistazo. */
function ColoredLink({ link }: { link: string }) {
  let u: URL;
  try { u = new URL(link); } catch { return <p className="lt-url">{link}</p>; }
  const get = (k: string) => u.searchParams.get(k);
  const rest = new URLSearchParams(u.searchParams);
  ["utm_source", "utm_medium", "utm_campaign", "utm_content"].forEach((k) => rest.delete(k));
  const restStr = rest.toString();
  const base = `${u.origin}${u.pathname}`;
  return (
    <p className="lt-url">
      <span>{base}</span>
      <span className="q">?</span>
      {restStr && <><span>{restStr}</span><span className="q">&amp;</span></>}
      <span className="k">utm_source=</span><span className="p-source">{get("utm_source")}</span>
      <span className="q">&amp;</span><span className="k">utm_medium=</span><span className="p-medium">{get("utm_medium")}</span>
      <span className="q">&amp;</span><span className="k">utm_campaign=</span><span className="p-campaign">{get("utm_campaign")}</span>
      {get("utm_content") && <><span className="q">&amp;</span><span className="k">utm_content=</span><span className="p-content">{get("utm_content")}</span></>}
    </p>
  );
}

type Res = { source: string; medium: string; campaign: string; content: string; placement: string; meta: boolean };

export default function LinkTool({ landings, rows }: { landings: L[]; rows: UtmLink[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  // Armado por pasos
  const [raw, setRaw] = useState("");
  const [tipo, setTipo] = useState<Tipo | null>(null);
  const [red, setRed] = useState<string | null>(null);
  const [presetId, setPresetId] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [creador, setCreador] = useState("");
  const [variante, setVariante] = useState<"anuncio-a" | "anuncio-b">("anuncio-a");
  const [owner, setOwner] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [notes, setNotes] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Historial
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [fLanding, setFLanding] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [draft, setDraft] = useState({ owner: "", start_date: "", end_date: "", notes: "" });

  const parsed = useMemo(() => parseUrl(raw), [raw]);
  const known = useMemo(() => (parsed ? landings.find((l) => { try { return [l.url, ...(l.urlsAnteriores ?? [])].some((x) => new URL(x).origin === parsed.origin); } catch { return false; } }) : undefined), [parsed, landings]);
  const urlMal = raw.trim().length > 3 && !parsed;

  const redes = tipo === "influencer" ? REDES_INFLUENCER : known ? (LANDING_NETWORKS[known.slug] ?? REDES_ORGANICO) : REDES_ORGANICO;
  const lugares = red ? PRESETS.filter((p) => p.source === red) : [];
  const preset = tipo === "organico" || tipo === "perfil" ? PRESETS.find((p) => p.id === presetId) : tipo === "email" ? PRESETS.find((p) => p.id === "email") : tipo === "qr" ? PRESETS.find((p) => p.id === "qr") : undefined;
  const needsTexto = !!preset && /\{(tema|lugar|barrio)\}/.test(preset.campaign);
  const slug = slugify(texto);

  const res: Res | null = useMemo(() => {
    if (!parsed || !tipo) return null;
    if (tipo === "meta") return { source: "meta", medium: "paid_social", campaign: META_CAMPAIGN, content: "", placement: "Anuncio de Meta", meta: true };
    if (tipo === "tiktok_ads") return { source: "tiktok", medium: "paid_social", campaign: TIKTOK_CAMPAIGN, content: "", placement: "Anuncio de TikTok Ads", meta: true };
    if (tipo === "google_ads" || tipo === "youtube_ads") {
      if (!slug) return null;
      const yt = tipo === "youtube_ads";
      return { source: yt ? "youtube" : "google", medium: yt ? "paid_video" : "cpc", campaign: `${slug}-${aamm()}`, content: variante, placement: yt ? "Anuncio de YouTube" : "Anuncio de Google Ads", meta: false };
    }
    if (tipo === "influencer") {
      const c = slugify(creador);
      if (!red || !c) return null;
      return { source: red, medium: "influencer", campaign: `${c}${slug ? `-${slug}` : ""}-${aamm()}`, content: "ugc", placement: `Influencer “UGC” · ${SOURCE_NAME[red] ?? red}`, meta: false };
    }
    if (!preset) return null;
    if (needsTexto && !slug) return null;
    const campaign = preset.campaign.replace(/\{(tema|lugar|barrio)\}/g, slug).replace("{aamm}", aamm());
    return { source: preset.source, medium: preset.medium, campaign, content: preset.content, placement: preset.label, meta: false };
  }, [parsed, tipo, red, preset, needsTexto, slug, creador, variante]);

  const link = parsed && res ? (res.meta ? (res.source === "tiktok" ? buildTikTokLink : buildMetaLink)(parsed.toString()) : buildLinkFromUrl(parsed.toString(), res)) : "";
  const problems = res ? reviewOf(res.campaign, res.content) : [];
  const key = res ? link : "";

  // La respuesta aparece como un mensaje: unos puntitos y después la barra con el link
  const [shown, setShown] = useState("");
  useEffect(() => {
    if (!key) { setShown(""); return; }
    const t = setTimeout(() => setShown(key), 550);
    return () => clearTimeout(t);
  }, [key]);
  useEffect(() => { setAviso(null); setCopied(null); }, [key]);
  const loading = !!key && shown !== key;
  const listo = !!key && shown === key;

  const elegirTipo = (t: Tipo) => { setTipo(t); setRed(null); setPresetId(null); setTexto(""); setCreador(""); setVariante("anuncio-a"); };
  const elegirPerfil = (id: string) => { elegirTipo("perfil"); setPresetId(id); };
  const reiniciar = () => { setRaw(""); setTipo(null); setRed(null); setPresetId(null); setTexto(""); setCreador(""); setVariante("anuncio-a"); setOwner(""); setFrom(""); setTo(""); setNotes(""); };

  const copiarYGuardar = async () => {
    if (!res || !parsed) return;
    const texto = link;   // siempre el link completo (destino + UTMs): también en Meta, donde va en “URL del sitio web”
    try { await navigator.clipboard.writeText(texto); setCopied("link"); } catch { setAviso({ ok: false, text: "No se pudo copiar: seleccioná el texto y copialo a mano." }); return; }
    setSaving(true);
    const r = await guardarLink({ url: parsed.toString(), placement: res.placement, source: res.source, medium: res.medium, campaign: res.campaign, content: res.content, owner, start_date: from || null, end_date: to || null, notes });
    setSaving(false);
    if (r.ok) { setAviso({ ok: true, text: "Copiado y guardado en el historial." }); router.refresh(); }
    else if (/ya está en el registro/i.test(r.error)) setAviso({ ok: true, text: "Copiado. Ese link ya estaba en el historial." });
    else setAviso({ ok: false, text: `Copiado, pero no se guardó en el historial: ${r.error}` });
  };

  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>, after?: () => void) =>
    start(async () => { const r = await fn(); setMsg(r.ok ? { ok: true, text: r.message ?? "Listo." } : { ok: false, text: r.error ?? "No se pudo completar." }); if (r.ok) { after?.(); router.refresh(); } });
  const copyRow = async (text: string, id: string) => { try { await navigator.clipboard.writeText(text); setCopied(id); setTimeout(() => setCopied((c) => (c === id ? null : c)), 1600); } catch { setMsg({ ok: false, text: "No se pudo copiar: seleccioná el texto y copialo a mano." }); } };

  const isLanding = (slug: string) => landings.some((l) => l.slug === slug);
  const shownRows = rows.filter((r) => (!fLanding || (fLanding === "__otros" ? !isLanding(r.landing) : r.landing === fLanding)) && (!fStatus || r.status === fStatus) && (!q || `${r.placement} ${r.campaign} ${r.content} ${r.owner ?? ""} ${r.notes ?? ""} ${r.source}`.toLowerCase().includes(q.toLowerCase())));
  const selVisibles = shownRows.filter((r) => sel.includes(r.id)).map((r) => r.id);
  const todasMarcadas = shownRows.length > 0 && selVisibles.length === shownRows.length;
  const marcar = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const borrar = (ids: string[], texto: string) => { if (ids.length && confirm(texto)) run(() => eliminarLinks(ids), () => { setSel((s) => s.filter((x) => !ids.includes(x))); setEditing(null); }); };
  const withWarnings = rows.filter((r) => reviewOf(r.campaign, r.content).length).length;
  const nameOf = (s: string) => landings.find((l) => l.slug === s)?.name ?? s;

  const csv = () => {
    const head = ["Fecha de alta", "Landing o destino", "Dónde va el link", "Fuente", "Medio", "Campaña", "Contenido", "Link completo", "Estado", "Inicio", "Fin", "Responsable", "Notas"];
    const esc = (v: string) => `"${(v ?? "").replace(/"/g, '""')}"`;
    const body = shownRows.map((r) => [r.created_at.slice(0, 10), nameOf(r.landing), r.placement, r.source, r.medium, r.campaign, r.content, r.link, STATUS_UTM[r.status], r.start_date ?? "", r.end_date ?? "", r.owner ?? "", r.notes ?? ""].map(esc).join(","));
    const blob = new Blob(["﻿" + [head.map(esc).join(","), ...body].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `registro-utm-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };

  const labelLugar = (label: string) => label.replace(/ de (Instagram|TikTok|YouTube|Facebook|Spotify|LinkedIn|WhatsApp)$/i, "").replace(/ de la página de LinkedIn$/i, "");

  return (
    <>
      <div className="lt-flow">
        <div className="card lt-s">
          <div className="lt-step" style={{ marginTop: 0 }}><span className="n">1</span>Pegá tu link</div>
          <input type="text" value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="https://landing-la-escapada.netlify.app" aria-label="Link de destino" autoFocus style={{ width: "100%" }} />
          {urlMal && <p className="lt-msg bad" style={{ margin: "8px 0 0" }}>Ese link no parece válido. Tiene que empezar con https://</p>}
          {parsed && <p className="muted small" style={{ margin: "8px 0 0" }}>{known ? <>Es la landing <b>{known.name}</b>.</> : <>Destino: <b>{parsed.hostname}</b>. Sirve cualquier link, no solo los de las landings.</>}</p>}
        </div>

        {parsed && (
          <div className="card lt-s">
            <div className="lt-step" style={{ marginTop: 0 }}><span className="n">2</span>¿Qué tipo de campaña es?</div>
            <div className="lt-tipos">
              {TIPOS.map((t) => (
                <button key={t.id} type="button" className={`lt-tipo ${tipo === t.id ? "on" : ""}`} onClick={() => elegirTipo(t.id)}>
                  <b>{t.label}</b><span>{t.help}</span>
                </button>
              ))}
            </div>
            <p className="lt-q" style={{ marginTop: 16 }}>Perfil de redes (el link fijo de cada perfil)</p>
            <div className="lt-tipos">
              {PERFILES.map((p) => (
                <button key={p.preset} type="button" className={`lt-tipo ${tipo === "perfil" && presetId === p.preset ? "on" : ""}`} onClick={() => elegirPerfil(p.preset)}>
                  <b>Perfil de {SOURCE_NAME[p.red]}</b><span>Bio o datos del perfil</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {parsed && tipo && tipo !== "perfil" && (
          <div className="card lt-s">
            <div className="lt-step" style={{ marginTop: 0 }}><span className="n">3</span>{tipo === "meta" ? "Listo, Meta completa el resto" : tipo === "tiktok_ads" ? "Listo, TikTok completa el resto" : "Un par de detalles"}</div>

            {(tipo === "organico" || tipo === "influencer") && (
              <div className="lt-sub">
                <p className="lt-q">¿En qué red?</p>
                <div className="chips">{redes.map((r) => <button key={r} type="button" className={`chip ${red === r ? "on" : ""}`} onClick={() => { setRed(r); setPresetId(null); }}>{SOURCE_NAME[r] ?? r}</button>)}</div>
              </div>
            )}

            {tipo === "organico" && red && (
              <div className="lt-sub lt-s">
                <p className="lt-q">¿Dónde va el link?</p>
                <div className="chips">
                  {lugares.map((p) => (
                    <button key={p.id} type="button" className={`chip ${presetId === p.id ? "on" : ""}`} onClick={() => setPresetId(p.id)}>
                      {labelLugar(p.label)}{p.permanent && <i title="Link permanente">permanente</i>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tipo === "organico" && preset && needsTexto && (
              <label className="field lt-sub lt-s">Tema
                <input type="text" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: episodio ia, verano" />
                <span className="hint">Se pasa a minúsculas y con guiones, y se agrega el año y el mes.</span>
              </label>
            )}

            {tipo === "influencer" && red && (
              <div className="lt-sub lt-s" style={{ display: "grid", gap: 12 }}>
                <label className="field">¿Quién es el creador o la creadora?
                  <input type="text" value={creador} onChange={(e) => setCreador(e.target.value)} placeholder="Ej.: maria perez" />
                </label>
                <label className="field">Tema (opcional)
                  <input type="text" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: lanzamiento" />
                </label>
              </div>
            )}

            {(tipo === "google_ads" || tipo === "youtube_ads") && (
              <div className="lt-sub" style={{ display: "grid", gap: 12 }}>
                <label className="field">Nombre de la campaña
                  <input type="text" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: sumate verano" />
                  <span className="hint">Se pasa a minúsculas y con guiones, y se agrega el año y el mes.</span>
                </label>
                <div><p className="lt-q">¿Qué anuncio es?</p>
                  <div className="chips">
                    <button type="button" className={`chip ${variante === "anuncio-a" ? "on" : ""}`} onClick={() => setVariante("anuncio-a")}>Anuncio A</button>
                    <button type="button" className={`chip ${variante === "anuncio-b" ? "on" : ""}`} onClick={() => setVariante("anuncio-b")}>Anuncio B</button>
                  </div>
                </div>
              </div>
            )}

            {tipo === "meta" && <p className="muted small" style={{ margin: 0 }}>Meta completa solo el nombre de la campaña y del anuncio. No hace falta una pregunta más.</p>}
            {tipo === "tiktok_ads" && <p className="muted small" style={{ margin: 0 }}>TikTok completa solo el nombre de la campaña y del anuncio. Con un link alcanza para todos los anuncios.</p>}
            {tipo === "email" && <p className="muted small" style={{ margin: 0 }}>Se arma como el newsletter de este mes.</p>}
            {tipo === "qr" && (
              <label className="field lt-sub">¿Dónde se va a ver?
                <input type="text" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ej.: palermo, evento verano" />
                <span className="hint">Se pasa a minúsculas y con guiones, y se agrega el año y el mes.</span>
              </label>
            )}
          </div>
        )}

        {loading && (
          <div className="lt-dots" role="status" aria-live="polite"><span /><span /><span /> Armando tu link</div>
        )}

        {listo && res && (
          <div className="lt-s">
            <div className="lt-bubble">
              <i className="lt-check" aria-hidden="true">✓</i>
              <div className="lt-bubble-body">
                <div className="lt-tags" style={{ margin: "0 0 6px" }}>
                  <span className="tag t-src">{SOURCE_NAME[res.source] ?? res.source}</span>
                  <span className="tag t-med">{res.medium}</span>
                  {res.content && <span className="tag t-con">{res.content}</span>}
                  <span className="tag t-land">{known?.name ?? parsed?.hostname}</span>
                </div>
                {res.meta ? (
                  <>
                    <p className="lt-url" style={{ marginBottom: 8 }}>{link}</p>
                    <p className="muted small" style={{ margin: 0 }}>Pegá el link completo como dirección de destino del anuncio. {res.source === "tiktok" ? "TikTok" : "Meta"} reemplaza solo <code>{res.source === "tiktok" ? TIKTOK_CAMPAIGN : "{{campaign.name}}"}</code> y <code>{res.source === "tiktok" ? "__CID_NAME__" : "{{ad.name}}"}</code> por los nombres de la campaña y del anuncio. No hace falta completar parámetros aparte.</p>
                  </>
                ) : <ColoredLink link={link} />}
                {problems.length > 0 ? <div className="err" style={{ margin: "8px 0 0" }}>{problems.map((p) => <div key={p}>{p}</div>)}</div> : <p className="lt-ok" style={{ margin: "4px 0 0" }}>Cumple las reglas del Plan de UTMs. Se guarda en el historial al copiarlo.</p>}
              </div>
              <div className="lt-bubble-actions">
                <button className="btn primary" type="button" disabled={saving || problems.length > 0} onClick={copiarYGuardar}>{copied === "link" ? "Copiado" : "Copiar"}</button>
              </div>
            </div>
            {aviso && <p className={`lt-msg ${aviso.ok ? "ok" : "bad"}`} style={{ margin: "8px 4px 0" }}>{aviso.text}</p>}
            <div className="actions" style={{ margin: "10px 4px 0" }}>
              {!res.meta && <a className="btn" href={link} target="_blank" rel="noopener noreferrer">Probar link</a>}
              <button className="btn" type="button" onClick={reiniciar}>Armar otro</button>
            </div>
            <details className="lt-more" style={{ margin: "0 4px" }}>
              <summary>Datos para el historial (opcional)</summary>
              <p className="muted small" style={{ margin: "6px 0 0" }}>Completalos antes de copiar: se guardan junto con el link.</p>
              <div className="row2" style={{ marginTop: 10 }}>
                <label className="field">Responsable<input type="text" value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Quién lo pone" /></label>
                <label className="field">Notas<input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ej.: reel del lanzamiento" /></label>
                <label className="field">Desde<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
                <label className="field">Hasta<input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
              </div>
            </details>
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <div className="head" style={{ marginBottom: 6 }}>
          <div>
            <h2>Historial</h2>
            <p className="muted small" style={{ margin: 0 }}>
              {rows.length} {rows.length === 1 ? "link" : "links"} · {rows.filter((r) => r.status === "active").length} en uso · {rows.filter((r) => r.status === "pending").length} pendientes de cargar
              {withWarnings > 0 && <> · <span style={{ color: "var(--bad)" }}>{withWarnings} con avisos</span></>}
            </p>
          </div>
          <div className="actions">
            <button className="btn" type="button" disabled={pending} onClick={() => run(cargarPermanentes)}>Cargar links permanentes</button>
            <button className="btn" type="button" onClick={csv} disabled={shownRows.length === 0}>Descargar CSV</button>
          </div>
        </div>
        {msg && <p className={`lt-msg ${msg.ok ? "ok" : "bad"}`} style={{ margin: "0 0 8px" }}>{msg.text}</p>}
        <div className="filters" style={{ margin: "10px 0 12px" }}>
          <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por campaña, lugar, responsable…" style={{ minWidth: 240 }} />
          <select value={fLanding} onChange={(e) => setFLanding(e.target.value)} aria-label="Landing"><option value="">Todos los destinos</option>{landings.map((l) => <option key={l.slug} value={l.slug}>{l.name}</option>)}<option value="__otros">Otros destinos</option></select>
          <select value={fStatus} onChange={(e) => setFStatus(e.target.value)} aria-label="Estado"><option value="">Todos los estados</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_UTM[s]}</option>)}</select>
          <span className="muted small">{shownRows.length} de {rows.length}</span>
        </div>

        {selVisibles.length > 0 && (
          <div className="lt-selbar" role="status">
            <b>{selVisibles.length} {selVisibles.length === 1 ? "seleccionado" : "seleccionados"}</b>
            <button className="btn sm danger" type="button" disabled={pending} onClick={() => borrar(selVisibles, selVisibles.length === 1 ? "¿Borrar el link seleccionado del historial? No se puede deshacer." : `¿Borrar los ${selVisibles.length} links seleccionados del historial? No se puede deshacer.`)}>Borrar seleccionados</button>
            <button className="btn sm" type="button" onClick={() => setSel([])}>Quitar la selección</button>
          </div>
        )}
        <div className="tablewrap">
          <table className="lt-table">
            <thead><tr><th style={{ width: 28 }}><input type="checkbox" aria-label="Marcar todos los que se ven" checked={todasMarcadas} onChange={() => setSel((s) => (todasMarcadas ? s.filter((x) => !shownRows.some((r) => r.id === x)) : [...new Set([...s, ...shownRows.map((r) => r.id)])]))} /></th><th>Link y lugar</th><th>Etiquetas</th><th>Estado</th><th>Fechas</th><th>Responsable</th><th>Revisión</th><th></th></tr></thead>
            <tbody>
              {shownRows.map((r) => {
                const rev = reviewOf(r.campaign, r.content);
                return (
                  <Fragment key={r.id}>
                    <tr>
                      <td><input type="checkbox" aria-label={`Marcar ${r.placement}`} checked={sel.includes(r.id)} onChange={() => marcar(r.id)} /></td>
                      <td><b>{r.placement}</b><div className="muted small">{nameOf(r.landing)} · alta {fmtDate(r.created_at)}</div></td>
                      <td>
                        <div className="lt-tags" style={{ margin: 0 }}><span className="tag t-src">{SOURCE_NAME[r.source] ?? r.source}</span><span className="tag t-med">{r.medium}</span>{r.content && <span className="tag t-con">{r.content}</span>}</div>
                        <div className="small" style={{ marginTop: 4 }}><code>{r.campaign}</code></div>
                      </td>
                      <td>
                        <select className={`lt-status s-${r.status}`} value={r.status} disabled={pending} onChange={(e) => run(() => actualizarLink(r.id, { status: e.target.value as UtmStatus }))} aria-label="Estado del link">
                          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_UTM[s]}</option>)}
                        </select>
                      </td>
                      <td className="small">{r.start_date || r.end_date ? <>{fmtDate(r.start_date)} → {fmtDate(r.end_date)}</> : <span className="muted">Sin fechas</span>}</td>
                      <td className="small">{r.owner || <span className="muted">—</span>}{r.notes && <div className="muted">{r.notes}</div>}</td>
                      <td>{rev.length === 0 ? <span className="badge running">OK</span> : <span className="badge" style={{ background: "var(--bad-soft)", color: "var(--bad)" }} title={rev.join(" ")}>Revisar</span>}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <button className="btn sm" type="button" onClick={() => copyRow(r.link, r.id)}>{copied === r.id ? "Copiado" : "Copiar"}</button>{" "}
                        <button className="btn sm danger" type="button" disabled={pending} onClick={() => borrar([r.id], `¿Borrar este link del historial? (${r.placement} · ${r.campaign}) No se puede deshacer.`)}>Borrar</button>{" "}
                        <button className="btn sm" type="button" onClick={() => { setEditing(editing === r.id ? null : r.id); setDraft({ owner: r.owner ?? "", start_date: r.start_date ?? "", end_date: r.end_date ?? "", notes: r.notes ?? "" }); }}>Editar</button>
                      </td>
                    </tr>
                    {editing === r.id && (
                      <tr className="lt-edit"><td colSpan={8}>
                        <p className="lt-url" style={{ marginBottom: 10 }}>{r.link}</p>
                        <div className="row2" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))" }}>
                          <label className="field">Responsable<input type="text" value={draft.owner} onChange={(e) => setDraft({ ...draft, owner: e.target.value })} /></label>
                          <label className="field">Desde<input type="date" value={draft.start_date} onChange={(e) => setDraft({ ...draft, start_date: e.target.value })} /></label>
                          <label className="field">Hasta<input type="date" value={draft.end_date} onChange={(e) => setDraft({ ...draft, end_date: e.target.value })} /></label>
                          <label className="field">Notas<input type="text" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} /></label>
                        </div>
                        <div className="actions" style={{ marginTop: 10 }}>
                          <button className="btn primary" type="button" disabled={pending} onClick={() => run(() => actualizarLink(r.id, draft), () => setEditing(null))}>Guardar cambios</button>
                          <button className="btn" type="button" onClick={() => setEditing(null)}>Cancelar</button>
                          <button className="btn danger" type="button" disabled={pending} onClick={() => { if (confirm("¿Quitar este link del historial? No se puede deshacer.")) run(() => eliminarLink(r.id), () => setEditing(null)); }}>Quitar del historial</button>
                        </div>
                      </td></tr>
                    )}
                  </Fragment>
                );
              })}
              {shownRows.length === 0 && <tr><td colSpan={8} className="muted" style={{ padding: 24, textAlign: "center" }}>{rows.length === 0 ? "El historial está vacío. Armá un link arriba y copialo: queda guardado acá." : "Ningún link coincide con los filtros."}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
