"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchJson } from "@/lib/clientFetch";
import { direccionDelLink, MAX_LINKS_POR_ALCANCE, type LinkCompartido, type TipoAlcance } from "@/lib/compartirCore";

/**
 * Cuentas: links para que un cliente vea su tabla de creatividades sin tener usuario en Pulso (ver lib/compartirCore.ts).
 * Quien tiene la página Finanzas crea, copia y desactiva los links de lo que está mirando (un cliente o una cuenta).
 */

const fmtFecha = (iso: string) => new Date(iso).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "numeric", month: "short", year: "numeric" });
const clean = (err: any) => String(err?.message || err).replace(/^HTTP \d+ — /, "");

export default function CompartirCard({ tipo, id, etiqueta, onCambio }: { tipo: TipoAlcance; id: string; etiqueta: string; onCambio?: () => void }) {
  const [links, setLinks] = useState<LinkCompartido[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState<string | null>(null);

  const cargar = useCallback(() => {
    setError(null);
    fetchJson<{ links: LinkCompartido[] }>(`/api/cuentas/compartir?${new URLSearchParams({ tipo, id })}`)
      .then((d) => setLinks(d.links))
      .catch((e) => {
        setLinks(null);
        setError(clean(e));
      });
  }, [tipo, id]);
  useEffect(() => {
    setLinks(null);
    cargar();
  }, [cargar]);

  async function crear() {
    setOcupado(true);
    setError(null);
    try {
      await fetchJson(`/api/cuentas/compartir`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tipo, id, etiqueta }) });
      cargar();
      onCambio?.();
    } catch (e) {
      setError(clean(e));
    } finally {
      setOcupado(false);
    }
  }

  async function desactivar(l: LinkCompartido) {
    if (!window.confirm(`¿Desactivar este link? Quien lo tenga deja de poder abrirlo en este momento.\n\nCreado el ${fmtFecha(l.creadoEl)} por ${l.creadoPor}.`)) return;
    setOcupado(true);
    setError(null);
    try {
      await fetchJson(`/api/cuentas/compartir?${new URLSearchParams({ token: l.token })}`, { method: "DELETE" });
      cargar();
      onCambio?.();
    } catch (e) {
      setError(clean(e));
    } finally {
      setOcupado(false);
    }
  }

  async function copiar(url: string, token: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(token);
      setTimeout(() => setCopiado((c) => (c === token ? null : c)), 2000);
    } catch {
      window.prompt("Copiá el link:", url);
    }
  }

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <h2>Compartir con el cliente</h2>
          <div className="card-sub">
            Un link para que <b>{etiqueta}</b> vea su tabla de creatividades sin tener usuario en Pulso. Ve solo eso, de lo suyo: ni otras pantallas ni otros clientes.
            No vence: lo cortás desactivándolo.
          </div>
        </div>
        <button className="btn" disabled={ocupado || links === null || links.length >= MAX_LINKS_POR_ALCANCE} onClick={crear}>
          {ocupado ? "Un momento…" : "Crear link"}
        </button>
      </div>

      {error && (
        <div className="mock-note">
          <span className="tq-arrow" style={{ color: "var(--status-warning)" }}>↘</span> <span>{error}</span>
        </div>
      )}
      {links && links.length === 0 && <div style={{ color: "var(--text-muted)", fontSize: 12.5 }}>Todavía no hay ningún link activo para {etiqueta}.</div>}

      {links?.map((l) => {
        const url = direccionDelLink(typeof window !== "undefined" ? window.location.origin : "", l.token);
        return (
          <div key={l.token} className="share-row">
            <input className="share-url" readOnly value={url} aria-label="Link para el cliente" onFocus={(e) => e.currentTarget.select()} />
            <div className="share-actions">
              <button className="btn" onClick={() => copiar(url, l.token)}>{copiado === l.token ? "¡Copiado!" : "Copiar"}</button>
              <a className="btn" href={url} target="_blank" rel="noopener noreferrer">Abrir</a>
              <button className="btn" disabled={ocupado} onClick={() => desactivar(l)}>Desactivar</button>
            </div>
            <div className="share-meta">Creado el {fmtFecha(l.creadoEl)} por {l.creadoPor}</div>
          </div>
        );
      })}
    </section>
  );
}
