"use client";

import { useEffect, useRef, useState } from "react";
import { canAccess, type requiredAccess, type Session } from "@/lib/access";
import { nombreSinAcceso, resumenAcceso, textoPedido } from "@/lib/tuAcceso";

/** Evento con el que el aviso de «sin acceso» abre el panel. */
const ABRIR = "pulso-abrir-tu-acceso";

/** Tarjeta (Vista general) o botón chico (encabezado) que abre el panel «Tu acceso». */
export default function TuAcceso({ session, variante }: { session: Session; variante: "tarjeta" | "chico" }) {
  const [abierto, setAbierto] = useState(false);
  const [pedidas, setPedidas] = useState<string[]>([]);
  const [copiado, setCopiado] = useState<"ok" | "no" | null>(null);
  const cerrar = useRef<HTMLButtonElement>(null);
  const r = resumenAcceso(session);

  useEffect(() => {
    const abrir = () => setAbierto(true);
    window.addEventListener(ABRIR, abrir);
    return () => window.removeEventListener(ABRIR, abrir);
  }, []);

  useEffect(() => {
    if (!abierto) return;
    const antes = document.activeElement as HTMLElement | null;
    cerrar.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("keydown", tecla);
      antes?.focus();
    };
  }, [abierto]);

  // En el mensaje, Medios va con las pantallas que se piden.
  const nombre = (i: { key: string; label: string; detalle?: string }) => (i.key === "medios" ? `${i.label} (${i.detalle})` : i.label);
  const texto = textoPedido(session.email, pedidas);
  const copiar = () => {
    setCopiado(null);
    navigator.clipboard?.writeText(texto).then(() => setCopiado("ok"), () => setCopiado("no"));
    if (!navigator.clipboard) setCopiado("no");
  };

  return (
    <>
      {variante === "tarjeta" ? (
        <button type="button" className="crm-seccion acceso-tarjeta" aria-haspopup="dialog" onClick={() => setAbierto(true)}>
          <span className="crm-seccion-nombre">Tu acceso</span>
          <span className="acceso-nivel">{r.nivel}</span>
          <span className="crm-seccion-desc">{r.explica}</span>
          <span className="crm-seccion-btn">Ver detalle</span>
        </button>
      ) : (
        <button type="button" className="perfiles-btn acceso-chico" aria-haspopup="dialog" onClick={() => setAbierto(true)}>
          Tu acceso
        </button>
      )}
      {abierto && (
        <div className="acceso-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) setAbierto(false); }}>
          <div className="acceso-panel" role="dialog" aria-modal="true" aria-labelledby="acceso-titulo">
            <div className="acceso-cab">
              <h2 id="acceso-titulo">Tu acceso</h2>
              <button type="button" className="perfiles-btn" ref={cerrar} onClick={() => setAbierto(false)}>Cerrar</button>
            </div>
            <div className="acceso-nivel">{r.nivel}</div>
            <p>{r.explica}</p>
            <h3>Podés ver</h3>
            <ul className="acceso-lista">
              {r.incluye.map((n) => (
                <li key={n.key}>
                  ✓ {n.label}
                  {n.detalle && <span className="acceso-detalle">Incluye: {n.detalle}.</span>}
                </li>
              ))}
            </ul>
            {r.faltan.length > 0 && (
              <>
                <h3>No incluido en tu acceso</h3>
                <p>Marcá lo que necesitás, copiá el mensaje y mandáselo a quien administra Pulso.</p>
                {r.faltan.map((f) => (
                  <label key={f.key} className="acceso-pedir">
                    <input
                      type="checkbox"
                      checked={pedidas.includes(nombre(f))}
                      onChange={(e) => { setCopiado(null); setPedidas((v) => (e.target.checked ? [...v, nombre(f)] : v.filter((x) => x !== nombre(f)))); }}
                    />{" "}
                    {f.label}
                    {f.detalle && <span className="acceso-detalle">Incluye: {f.detalle}.</span>}
                  </label>
                ))}
                <p className="acceso-texto">{texto}</p>
                <button type="button" className="acceso-copiar" onClick={copiar}>Copiar pedido de acceso</button>
                <p role="status">
                  {copiado === "ok" ? "Mensaje copiado." : copiado === "no" ? "No se pudo copiar: seleccioná el texto de arriba." : ""}
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

/** Aviso cuando Pulso te trajo a tu inicio porque intentaste abrir algo que no tenés. */
export function AvisoSinAcceso({ session }: { session: Session }) {
  const [nombre, setNombre] = useState<string | null>(null);
  useEffect(() => {
    const url = new URL(window.location.href);
    const pedido = url.searchParams.get("sin_acceso");
    // Si la persona sí lo tiene (enlace viejo, o ya se lo habilitaron), no hay nada que avisar.
    setNombre(pedido && canAccess(session, pedido as ReturnType<typeof requiredAccess>) ? null : nombreSinAcceso(pedido));
  }, [session]);
  if (!nombre) return null;
  return (
    <div className="crm-aviso" role="status">
      <strong>No tenés acceso a «{nombre}».</strong> Te trajimos a tu inicio.{" "}
      <button type="button" className="acceso-enlace" onClick={() => window.dispatchEvent(new Event(ABRIR))}>Ver mi acceso</button>
    </div>
  );
}
