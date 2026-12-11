"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { fetchJson } from "@/lib/clientFetch";
import { direccionDelLink, type LinkCompartido } from "@/lib/compartirCore";

/**
 * Cuentas: registro de todos los links para clientes que están activos, agrupados por cliente o cuenta.
 * Es un desplegable (cerrado de entrada) justo debajo de «Compartir con el cliente», para copiar cualquier link desde un solo lugar.
 * `version` cambia cuando se crea o desactiva un link arriba, para que el registro se actualice solo.
 */

const fmtFecha = (iso: string) => new Date(iso).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "numeric", month: "short", year: "numeric" });
const clean = (err: any) => String(err?.message || err).replace(/^HTTP \d+ — /, "");

export default function RegistroLinksCard({ version }: { version: number }) {
  const [links, setLinks] = useState<LinkCompartido[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);

  const cargar = useCallback(() => {
    setError(null);
    fetchJson<{ links: LinkCompartido[] }>("/api/cuentas/compartir?todos=1")
      .then((d) => setLinks(d.links))
      .catch((e) => setError(clean(e)));
  }, []);
  useEffect(() => {
    cargar();
  }, [cargar, version]);

  const grupos = useMemo(() => {
    const m = new Map<string, LinkCompartido[]>();
    for (const l of links ?? []) m.set(l.etiqueta, [...(m.get(l.etiqueta) ?? []), l]);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "es"));
  }, [links]);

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
    <details className="card registro-links">
      <summary>
        <div>
          <h2>Registro de links generados{links ? ` (${links.length})` : ""}</h2>
          <div className="card-sub">Todos los links activos, por cliente. Se copian desde acá.</div>
        </div>
      </summary>

      {error && (
        <div className="mock-note">
          <span className="tq-arrow" style={{ color: "var(--status-warning)" }}>↘</span> <span>{error}</span>
        </div>
      )}
      {!links && !error && <div style={{ color: "var(--text-muted)", fontSize: 12.5 }}>Cargando…</div>}
      {links && links.length === 0 && <div style={{ color: "var(--text-muted)", fontSize: 12.5 }}>Todavía no se generó ningún link.</div>}

      {grupos.map(([nombre, lista]) => (
        <div key={nombre}>
          <div className="registro-grupo">{nombre}</div>
          {lista.map((l) => {
            const url = direccionDelLink(typeof window !== "undefined" ? window.location.origin : "", l.token);
            return (
              <div key={l.token} className="share-row">
                <input className="share-url" readOnly value={url} aria-label={`Link de ${nombre}`} onFocus={(e) => e.currentTarget.select()} />
                <div className="share-actions">
                  <button className="btn" onClick={() => copiar(url, l.token)}>{copiado === l.token ? "¡Copiado!" : "Copiar"}</button>
                  <a className="btn" href={url} target="_blank" rel="noopener noreferrer">Abrir</a>
                </div>
                <div className="share-meta">Creado el {fmtFecha(l.creadoEl)} por {l.creadoPor}</div>
              </div>
            );
          })}
        </div>
      ))}
    </details>
  );
}
