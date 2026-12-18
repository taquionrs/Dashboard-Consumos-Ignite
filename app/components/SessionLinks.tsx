"use client";

import { useEffect, useState } from "react";
import type { Session } from "@/lib/access";
import { BIBLIOTECA_PATH, CRM_PATH, veVistaGeneral } from "@/lib/access";
import { CONFIGURACION_PATH, EVENTO_MENU, esPerfil, leerPreferencia, opcionesDe, opcionesDelMenu, type MenuKey, type PreferenciaMenu } from "@/lib/menu";

const muted = { fontSize: 12.5, color: "var(--text-muted)" };

/**
 * Encabezado: links a las otras secciones que el usuario tiene habilitadas
 * (Cortes, Equivalencias, Usuarios…; los perfiles van en el desplegable «Perfiles») y la cuenta con la que entró, con la salida.
 * Qué links se ven y en qué orden lo elige cada persona en /configuracion (lib/menu.ts):
 * es una preferencia de este navegador. "Configuración" siempre se ve.
 */
export default function SessionLinks({ session, current }: { session: Session; current: MenuKey | "configuracion" | "biblioteca" | "crm" }) {
  // Primero se dibuja el orden de siempre (igual en el servidor y en el navegador) y recién después se aplica la preferencia.
  const [pref, setPref] = useState<PreferenciaMenu | null>(null);
  useEffect(() => {
    const leer = () => setPref(leerPreferencia());
    leer();
    window.addEventListener("storage", leer);
    window.addEventListener(EVENTO_MENU, leer);
    return () => {
      window.removeEventListener("storage", leer);
      window.removeEventListener(EVENTO_MENU, leer);
    };
  }, []);
  // Los perfiles (Medios/Ignite, Cuentas, Web, Finanzas) están en el desplegable «Perfiles» (PerfilesMenu); acá quedan los demás enlaces.
  const links = opcionesDelMenu(opcionesDe(session).filter((o) => !esPerfil(o.key)), pref).filter((o) => o.key !== current);
  return (
    <>
      {/* Vista general: siempre primera y no se puede ocultar (es la pantalla de inicio); el perfil Finanzas no la ve. */}
      {current !== "crm" && veVistaGeneral(session) && (
        <a href={CRM_PATH} style={muted}>
          Vista general
        </a>
      )}
      {links.map((o) => (
        <a key={o.key} href={o.href} style={muted}>
          {o.enlace}
        </a>
      ))}
      {current !== "biblioteca" && (
        <a href={BIBLIOTECA_PATH} style={muted}>
          📚 Biblioteca
        </a>
      )}
      {current !== "configuracion" && (
        <a href={CONFIGURACION_PATH} style={muted}>
          ⚙ Configuración
        </a>
      )}
      {session.email && (
        <span style={muted}>
          {session.email} ·{" "}
          <a href="/auth/logout" style={{ color: "inherit" }}>
            Salir
          </a>
        </span>
      )}
    </>
  );
}
