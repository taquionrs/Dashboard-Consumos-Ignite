"use client";

import { useEffect, useRef, useState } from "react";
import { PageHeader } from "./PageChrome";
import type { Session } from "@/lib/access";
import { esPerfil, guardarPreferencia, leerPreferencia, menuIgual, menuNormalizado, moverClave, opcionesDe, type PreferenciaMenu } from "@/lib/menu";

/**
 * Configuración del menú del encabezado: qué enlaces ver y en qué orden. Los cambios son un borrador hasta tocar Guardar;
 * Descartar los deshace. Es una preferencia de este navegador (lib/menu.ts). Ver docs/how-to/configurar-el-menu.md.
 */
export default function ConfiguracionView({ session }: { session: Session }) {
  // Los perfiles (Medios/Ignite, Cuentas, Web, Finanzas) están siempre en el desplegable «Perfiles»: acá se ordenan solo los demás enlaces.
  const opciones = opcionesDe(session).filter((o) => !esPerfil(o.key));
  const [guardado, setGuardado] = useState<PreferenciaMenu>({ orden: [], ocultas: [] });
  const [borrador, setBorrador] = useState<PreferenciaMenu | null>(null);
  const [mensaje, setMensaje] = useState<{ texto: string; ok: boolean } | null>(null);
  const foco = useRef<string | null>(null);

  useEffect(() => setGuardado(leerPreferencia()), []);

  const g = menuNormalizado(opciones, guardado);
  const b = menuNormalizado(opciones, borrador ?? guardado);
  const sucio = !menuIgual(b, g);

  // Avisa si se intenta salir de la página con cambios sin guardar.
  useEffect(() => {
    if (!sucio) return;
    const aviso = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [sucio]);

  // Después de cada cambio el foco vuelve al control que se tocó (al mover una fila, React la reubica y el navegador lo suelta).
  useEffect(() => {
    if (!foco.current) return;
    const el = document.querySelector<HTMLElement>(`[data-foco="${foco.current}"]`);
    if (el && !(el as HTMLButtonElement).disabled) el.focus();
    foco.current = null;
  });

  const cambiar = (nuevo: PreferenciaMenu, f: string) => {
    foco.current = f;
    setMensaje(null);
    setBorrador(nuevo);
  };
  const alternar = (key: string, visible: boolean) =>
    cambiar({ orden: b.orden, ocultas: visible ? b.ocultas.filter((k) => k !== key) : [...b.ocultas, key] }, `vis-${key}`);
  const mover = (key: string, dir: "arriba" | "abajo") => {
    const orden = moverClave(b.orden, key, dir);
    const i = orden.indexOf(key);
    // si el botón tocado quedó sin lugar (llegó al borde), el foco pasa al otro para seguir moviendo con el teclado
    const otro = dir === "arriba" && i === 0 ? "abajo" : dir === "abajo" && i === orden.length - 1 ? "arriba" : dir;
    cambiar({ orden, ocultas: b.ocultas }, `${otro}-${key}`);
  };
  const guardar = () => {
    const ok = guardarPreferencia(b);
    setGuardado(b);
    setBorrador(null);
    setMensaje(ok ? { texto: "Listo, guardamos tu menú.", ok: true } : { texto: "Guardado solo hasta que cierres esta pestaña: este navegador no deja guardar preferencias.", ok: false });
  };
  const descartar = () => {
    setBorrador(null);
    setMensaje({ texto: "Descartamos los cambios.", ok: true });
  };

  return (
    <div className="wrap">
      <PageHeader
        title="Pulso Ignite — Configuración"
        sub="Elegí qué enlaces ver en el encabezado y en qué orden"
        session={session}
        current="configuracion"
      />
      <div className="menu-cfg-card">
        <h2>Menú</h2>
        <p className="hint">
          Prendé o apagá cada enlace con el interruptor y usá ↑ ↓ para cambiar el orden. Nada se aplica hasta que toques <b>Guardar</b>; <b>Descartar</b> deshace lo que
          cambiaste. “Configuración” siempre queda visible. Lo que apagues no se borra: la pantalla sigue funcionando y podés volver a prenderlo cuando quieras. Es una
          preferencia de este navegador: no cambia el menú de tus compañeros ni los permisos de nadie.
        </p>
        {opciones.length === 0 ? (
          <p className="hint">Con tus permisos actuales no hay enlaces para ordenar.</p>
        ) : (
          <ul className="menu-cfg">
            {b.orden.map((key, n) => {
              const o = opciones.find((x) => x.key === key)!;
              const visible = !b.ocultas.includes(key);
              return (
                <li key={key} className={visible ? "" : "oculta"}>
                  <label className="sw">
                    <input type="checkbox" role="switch" checked={visible} data-foco={`vis-${key}`} aria-label={`Mostrar ${o.label} en el menú`} onChange={(e) => alternar(key, e.target.checked)} />
                    <span className="sw-pista" />
                  </label>
                  <div className="menu-cfg-txt">
                    <b>{o.label}</b>
                    <div>{o.detalle}</div>
                  </div>
                  <span className="menu-cfg-mover">
                    <button type="button" className="btn mini" data-foco={`arriba-${key}`} aria-label={`Subir ${o.label}`} title="Subir" disabled={n === 0} onClick={() => mover(key, "arriba")}>
                      ↑
                    </button>
                    <button type="button" className="btn mini" data-foco={`abajo-${key}`} aria-label={`Bajar ${o.label}`} title="Bajar" disabled={n === b.orden.length - 1} onClick={() => mover(key, "abajo")}>
                      ↓
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <div className="menu-cfg-barra">
          <button type="button" className="btn primary" disabled={!sucio} onClick={guardar}>
            Guardar
          </button>
          <button type="button" className="btn" disabled={!sucio} onClick={descartar}>
            Descartar
          </button>
          <button type="button" className="btn" data-foco="todo" disabled={opciones.length === 0} onClick={() => cambiar({ orden: b.orden, ocultas: [] }, "todo")}>
            Mostrar todo
          </button>
          <button type="button" className="btn" data-foco="orden" disabled={opciones.length === 0} onClick={() => cambiar({ orden: opciones.map((o) => o.key), ocultas: b.ocultas }, "orden")}>
            Volver al orden de siempre
          </button>
          <span role="status" className={`menu-cfg-estado ${sucio ? "aviso" : mensaje?.ok ? "ok" : ""}`}>
            {sucio ? "Tenés cambios sin guardar. Si salís de esta pantalla, se descartan." : (mensaje?.texto ?? "Todo guardado.")}
          </span>
        </div>
      </div>
    </div>
  );
}
