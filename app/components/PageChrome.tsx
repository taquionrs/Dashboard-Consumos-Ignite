"use client";

import type { ReactNode } from "react";
import NovedadesBell from "./NovedadesBell";
import SessionLinks from "./SessionLinks";
import PerfilesMenu from "./PerfilesMenu";
import TuAcceso, { AvisoSinAcceso } from "./TuAcceso";
import { veProyectado, veVistaGeneral, PROYECTADO_PATH, type PageKey, type Session } from "@/lib/access";

/**
 * Encabezado y sub-navegación comunes. Se dibujan SIEMPRE, también mientras la
 * pantalla carga o si falla: así la campanita y los enlaces nunca desaparecen.
 * Los enlaces y las pestañas muestran solo lo que el usuario tiene habilitado
 * (sesión que arma middleware.ts; ver lib/access.ts).
 */

export function PageHeader({ title, sub, session, current, extra }: { title: string; sub: string; session: Session; current: "finanzas" | "medios" | "usuarios" | "equivalencias" | "cortes" | "cuentas" | "web" | "configuracion" | "biblioteca" | "crm"; extra?: ReactNode }) {
  return (
    <>
    <header className="top">
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/taquion-isotipo.png" alt="Taquión" className="brand-mark" width={30} height={30} />
        <div>
          <h1>{title}</h1>
          <div className="sub">{sub}</div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 16, minWidth: 0, maxWidth: "100%" }}>
        <PerfilesMenu session={session} current={current} />
        {/* Quien no ve la Vista general (perfil Finanzas) no tiene la tarjeta: acá va el mismo panel. */}
        {!veVistaGeneral(session) && <TuAcceso session={session} variante="chico" />}
        <div style={{ textAlign: "right", minWidth: 0 }}>
          {extra}
          {/* Con muchos links el menú se desplaza hacia el costado en vez de partirse en varias filas (ver .menu-scroll). */}
          <div className="menu-scroll">
            <SessionLinks session={session} current={current} />
          </div>
        </div>
        <NovedadesBell session={session} />
      </div>
    </header>
    <AvisoSinAcceso session={session} />
    </>
  );
}

const MEDIOS_TABS: { key: PageKey | "proyectado"; href: string; label: string }[] = [
  { key: "proyectado", href: PROYECTADO_PATH, label: "Proyectado" },
  { key: "campanas", href: "/medios", label: "Campañas" },
  { key: "anuncios", href: "/medios/anuncios", label: "Anuncios" },
  { key: "comparacion", href: "/medios/comparacion", label: "Comparación de plataformas" },
  { key: "alertas", href: "/medios/alertas", label: "Alertas" },
];

/** Pestañas de Medios: solo las páginas que el usuario tiene habilitadas. */
export function MediosSubnav({ current, session }: { current: string; session: Session }) {
  return (
    <nav className="medios-subnav">
      {MEDIOS_TABS.filter((t) => (t.key === "proyectado" ? veProyectado(session) : session.pages.includes(t.key))).map((t) => (
        <a key={t.href} href={t.href} aria-current={t.href === current ? "page" : undefined}>
          {t.label}
        </a>
      ))}
    </nav>
  );
}

export function MediosHeader({ sub, session }: { sub: string; session: Session }) {
  return <PageHeader title="Pulso Ignite — Medios" sub={sub} session={session} current="medios" />;
}
