"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Session } from "@/lib/access";
import { perfilesDe, type MenuKey } from "@/lib/menu";

/**
 * Encabezado: desplegable «Perfiles» con los perfiles que la persona puede abrir (Medios/Ignite, Cuentas, Web, Finanzas).
 * Va afuera del menú que se desplaza (.menu-scroll), para que la lista no quede recortada.
 */
export default function PerfilesMenu({ session, current }: { session: Session; current: MenuKey | "configuracion" | "biblioteca" | "crm" | string }) {
  const [abierto, setAbierto] = useState(false);
  // Lado por el que se abre la lista: hacia la derecha si el botón está cerca del borde izquierdo (encabezado partido en dos filas), si no hacia la izquierda.
  const [lado, setLado] = useState<"izq" | "der">("der");
  const caja = useRef<HTMLDivElement>(null);
  const perfiles = perfilesDe(session);

  useLayoutEffect(() => {
    if (!abierto || !caja.current) return;
    const r = caja.current.getBoundingClientRect();
    const ancho = 230; // un poco más que el ancho mínimo de la lista
    setLado(r.right - ancho < 8 ? "izq" : "der");
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (caja.current && !caja.current.contains(e.target as Node)) setAbierto(false); };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setAbierto(false); };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  if (perfiles.length === 0) return null;
  return (
    <div className="perfiles-menu" ref={caja}>
      <button type="button" className="perfiles-btn" aria-haspopup="true" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>
        Perfiles <span aria-hidden="true">▾</span>
      </button>
      {abierto && (
        <ul className={`perfiles-lista ${lado === "izq" ? "abre-der" : ""}`}>
          {perfiles.map((p) => (
            <li key={p.key}>
              <a href={p.href} aria-current={p.key === current ? "page" : undefined}>
                {p.perfil}
                {p.key === current && <span className="perfiles-aca"> · estás acá</span>}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
