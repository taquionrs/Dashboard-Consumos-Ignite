"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { etiquetaEvento, etiquetaDestino } from "@/lib/web/etiquetas";
import TuAcceso from "./TuAcceso";
import { detalleDeMedios, SECCIONES } from "@/lib/tuAcceso";
import { PageHeader } from "./PageChrome";
import { PAGES, type Session } from "@/lib/access";
import {
  colorDeSemaforo,
  formatoNumero,
  formatoPesos,
  formatoPorcentaje,
  hoyArgentina,
  PERIODOS_CRM,
  rangoDePeriodo,
  validarRango,
  type ClienteSemaforo,
  type FilaEvento,
  type FilaVideo,
  type PasoEmbudo,
  type PeriodoCrm,
} from "@/lib/crmCore";

/**
 * Vista general: copia de LECTURA del CRM de Comunidades (el resumen diario y semanal por cliente). Pulso no calcula nada de esto:
 * se lo pide al CRM (app/api/crm-vista-general). Es la pantalla de inicio de todos los perfiles menos Finanzas, así que además de los
 * datos explica la herramienta: qué se puede ver, una guía corta de primer uso y ayudas en cada bloque.
 */

const CRM_URL = "https://crm-comunidades-v2.vercel.app";

/** Qué muestra cada sección de Pulso, en una frase (para las tarjetas de «Qué podés ver en Pulso»). */
const DESCRIPCION: Record<string, string> = {
  finanzas: "Gasto de cada cliente contra el presupuesto, cortes y equivalencias.",
  cuentas: "Gasto por marca y ocasión contra el presupuesto del año.",
  medios: "Cómo rinde la pauta de Meta, Google y TikTok.",
  web: "De dónde llega el tráfico de las landings y qué hace.",
};

interface Respuesta<T> {
  data: T | null;
  warning?: string;
  actualizadoAl: string | null;
  ultimoDiaMeta: string | null;
  error?: string;
}

async function pedir<T>(params: Record<string, string>): Promise<Respuesta<T>> {
  try {
    const res = await fetch(`/api/crm-vista-general?${new URLSearchParams(params)}`, { cache: "no-store" });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { data: null, actualizadoAl: null, ultimoDiaMeta: null, error: body?.error || `Error ${res.status}` };
    return body as Respuesta<T>;
  } catch {
    return { data: null, actualizadoAl: null, ultimoDiaMeta: null, error: "No se pudo conectar con Pulso. Revisá tu conexión y recargá." };
  }
}

const fechaCorta = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
const horaCorta = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

/** Ayuda «?» de cada bloque: se abre con un toque o con el teclado (no depende de pasar el mouse). */
function Ayuda({ children }: { children: ReactNode }) {
  return (
    <details className="crm-ayuda">
      <summary aria-label="Qué significa esto">?</summary>
      <div className="crm-ayuda-texto">{children}</div>
    </details>
  );
}

function Bloque({ titulo, ayuda, children }: { titulo: string; ayuda: ReactNode; children: ReactNode }) {
  return (
    <section className="crm-bloque">
      <h2>
        {titulo} <Ayuda>{ayuda}</Ayuda>
      </h2>
      {children}
    </section>
  );
}

const Vacio = ({ children }: { children: ReactNode }) => <p className="crm-vacio">{children}</p>;

export default function CrmVistaGeneralView({ session }: { session: Session }) {
  const hoy = useMemo(() => hoyArgentina(), []);
  const [clientes, setClientes] = useState<ClienteSemaforo[] | null>(null);
  const [errorClientes, setErrorClientes] = useState<string | null>(null);
  const [avisoClientes, setAvisoClientes] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ actualizadoAl: string | null; ultimoDiaMeta: string | null }>({ actualizadoAl: null, ultimoDiaMeta: null });
  const [slug, setSlug] = useState<string>("");
  const [periodo, setPeriodo] = useState<PeriodoCrm>("7d");
  const [propio, setPropio] = useState({ desde: hoy, hasta: hoy });

  const [video, setVideo] = useState<Respuesta<FilaVideo[]> | null>(null);
  const [embudo, setEmbudo] = useState<Respuesta<PasoEmbudo[]> | null>(null);
  const [eventos, setEventos] = useState<Respuesta<FilaEvento[]> | null>(null);

  // Guía de primer uso: abierta la primera vez y plegada después (se recuerda por persona).
  const [guiaAbierta, setGuiaAbierta] = useState(false);

  useEffect(() => {
    let vivo = true;
    pedir<{ vista: boolean }>({ recurso: "guia" }).then((r) => {
      if (!vivo) return;
      const yaVista = (r as unknown as { vista: boolean | null }).vista;
      // Si no se puede saber (sin base), se muestra plegada: no molestar en cada entrada.
      if (yaVista === false) {
        setGuiaAbierta(true);
        fetch("/api/crm-vista-general", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ recurso: "guia" }) }).catch(() => {});
      }
    });
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    let vivo = true;
    pedir<ClienteSemaforo[]>({ recurso: "semaforo" }).then((r) => {
      if (!vivo) return;
      setErrorClientes(r.error ?? null);
      setAvisoClientes(r.warning ?? null);
      setMeta({ actualizadoAl: r.actualizadoAl, ultimoDiaMeta: r.ultimoDiaMeta });
      setClientes(r.data ?? []);
      // Siempre hay un cliente elegido para que la pantalla no quede vacía.
      if (r.data && r.data.length > 0) setSlug((actual) => actual || r.data![0].slug);
    });
    return () => {
      vivo = false;
    };
  }, []);

  const rango = useMemo(() => {
    const r = rangoDePeriodo(periodo, hoy, propio);
    return validarRango(r.desde, r.hasta);
  }, [periodo, hoy, propio]);

  const cargar = useCallback(() => {
    if (!slug || !rango.ok) return;
    const base = { cliente: slug, desde: rango.desde, hasta: rango.hasta };
    setVideo(null);
    setEmbudo(null);
    setEventos(null);
    let vivo = true;
    pedir<FilaVideo[]>({ recurso: "video", ...base }).then((r) => vivo && setVideo(r));
    pedir<PasoEmbudo[]>({ recurso: "embudo", ...base }).then((r) => vivo && setEmbudo(r));
    pedir<FilaEvento[]>({ recurso: "eventos", ...base }).then((r) => vivo && setEventos(r));
    return () => {
      vivo = false;
    };
  }, [slug, rango]);
  useEffect(() => cargar(), [cargar]);

  const cliente = clientes?.find((c) => c.slug === slug) ?? null;
  const habilitadas = new Set(session.pages);
  const sinCrm = errorClientes !== null || (clientes !== null && clientes.length === 0 && !!avisoClientes);

  return (
    <div className="wrap">
      <PageHeader title="Pulso Ignite — Vista general" sub="Resumen diario y semanal por cliente, desde el CRM de Comunidades" session={session} current="crm" />

      <div className="crm-aviso" role="note">
        <strong>Copia de lectura del CRM de Comunidades.</strong> Para corregir o ver el detalle,{" "}
        <a href={CRM_URL} target="_blank" rel="noopener noreferrer">
          entrar al CRM
        </a>
        . Último día con datos de Meta: <strong>{fechaCorta(meta.ultimoDiaMeta)}</strong> · Actualizado el {horaCorta(meta.actualizadoAl)}
      </div>

      <section className="crm-guia">
        <div className="crm-guia-cab">
          <h2>Qué podés ver en Pulso</h2>
          <button type="button" className="crm-como" aria-expanded={guiaAbierta} onClick={() => setGuiaAbierta((v) => !v)}>
            Cómo se usa {guiaAbierta ? "▴" : "▾"}
          </button>
        </div>
        {guiaAbierta && (
          <ol className="crm-pasos">
            <li>
              <strong>Elegí un cliente</strong> y un período, acá abajo.
            </li>
            <li>
              <strong>Mirá el semáforo:</strong> rojo pide acción hoy, amarillo conviene revisarlo, verde está en orden.
            </li>
            <li>
              <strong>Revisá el video y el embudo:</strong> qué anuncios enganchan y dónde se cae la gente.
            </li>
            <li>
              <strong>Abrí el detalle en el CRM</strong> si necesitás corregir o ver más. Esta pantalla solo lee.
            </li>
            <li className="crm-pasos-pie">
              Más ayuda en la{" "}
              <a href="/biblioteca">
                Biblioteca
              </a>{" "}
              (guía de uso de Pulso).
            </li>
          </ol>
        )}
        <div className="crm-secciones">
          {SECCIONES.map((sec) => {
            // Medios es una sola tarjeta: abre la primera pantalla habilitada y detalla cuáles trae.
            const paginas = PAGES.filter((p) => sec.pages.includes(p.key) && habilitadas.has(p.key));
            const detalle = sec.key === "medios" ? detalleDeMedios(paginas.length ? paginas.map((p) => p.key) : sec.pages) : null;
            const contenido = (
              <>
                <span className="crm-seccion-nombre">{sec.label}</span>
                <span className="crm-seccion-desc">{DESCRIPCION[sec.key]}</span>
                {detalle && <span className="crm-seccion-desc">Incluye {detalle}.</span>}
                <span className="crm-seccion-btn">{paginas.length ? "Abrir" : "Pedí acceso a un administrador"}</span>
              </>
            );
            return paginas.length ? (
              <a key={sec.key} className="crm-seccion" href={paginas[0].path}>{contenido}</a>
            ) : (
              <div key={sec.key} className="crm-seccion apagada" aria-disabled="true">{contenido}</div>
            );
          })}
          <TuAcceso session={session} variante="tarjeta" />
        </div>
      </section>

      <section className="crm-selector">
        <p className="hint">Elegí un cliente y un período para ver su resumen.</p>
        <div className="crm-selector-fila">
          <label>
            Cliente{" "}
            <select className="alerts-select" value={slug} onChange={(e) => setSlug(e.target.value)} disabled={!clientes || clientes.length === 0}>
              {(clientes ?? []).map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </label>
          <div className="crm-periodos" role="group" aria-label="Período">
            {PERIODOS_CRM.map((p) => (
              <button key={p.key} type="button" className="crm-periodo" aria-pressed={periodo === p.key} onClick={() => setPeriodo(p.key)}>
                {p.label}
              </button>
            ))}
          </div>
          {periodo === "propio" && (
            <span className="crm-fechas">
              <label>
                Desde <input type="date" value={propio.desde} max={propio.hasta} onChange={(e) => setPropio((p) => ({ ...p, desde: e.target.value }))} />
              </label>
              <label>
                Hasta <input type="date" value={propio.hasta} min={propio.desde} max={hoy} onChange={(e) => setPropio((p) => ({ ...p, hasta: e.target.value }))} />
              </label>
            </span>
          )}
        </div>
        {!rango.ok && <p className="crm-error">{rango.error}</p>}
      </section>

      {errorClientes && <div className="banner error">{errorClientes}</div>}
      {avisoClientes && <div className="banner warn">{avisoClientes}</div>}
      {clientes === null && <Vacio>Cargando los clientes del CRM…</Vacio>}
      {clientes !== null && clientes.length === 0 && !sinCrm && <Vacio>El CRM no tiene clientes activos para mostrar. Si esperabas ver alguno, revisá en el CRM que esté dado de alta y activo.</Vacio>}
      {clientes !== null && clientes.length === 0 && sinCrm && (
        <Vacio>No hay datos del CRM por ahora. El aviso de arriba dice por qué; si sigue igual, avisale a un administrador.</Vacio>
      )}

      {cliente && (
        <>
          <Bloque titulo="Semáforo del cliente" ayuda={<>Cuenta las acciones pendientes del cliente en el CRM. <strong>Rojo:</strong> hay alguna urgente. <strong>Amarillo:</strong> hay algo para revisar. <strong>Verde:</strong> nada pendiente importante.</>}>
            <div className={`crm-semaforo ${colorDeSemaforo(cliente)}`}>
              <span className="crm-luz" aria-hidden="true" />
              <div>
                <div className="crm-sem-cifras">
                  <strong>{cliente.rojas}</strong> {cliente.rojas === 1 ? "alerta roja" : "alertas rojas"} · <strong>{cliente.amarillas}</strong> {cliente.amarillas === 1 ? "amarilla" : "amarillas"}
                </div>
                <div className="crm-sem-principal">{cliente.principal ? `Principal: ${cliente.principal}` : "Sin acciones pendientes."}</div>
                <div className="crm-sem-meta">Último día con datos de Meta: {fechaCorta(cliente.ultimoDiaMeta)}</div>
              </div>
            </div>
          </Bloque>

          <Bloque titulo="Video por anuncio" ayuda={<><strong>Hook</strong> = de cada 100 veces que se mostró el video, cuántas se vieron al menos 3 segundos (¿engancha?). <strong>Hold</strong> = de quienes lo vieron 3 segundos, cuántos siguieron hasta el final o 15 segundos (¿retiene?). Si el dato no llegó de Meta se muestra «—», nunca 0.</>}>
            <TablaVideo r={video} />
          </Bloque>

          <Bloque titulo="Embudo del cliente" ayuda={<>Los pasos de la gente desde que ve la landing hasta que entra a la comunidad, en orden. Cada paso dice de dónde sale el número. «Entradas al flow» solo aparece si el cliente usa ManyChat.</>}>
            <TablaEmbudo r={embudo} />
          </Bloque>

          <Bloque titulo="Eventos de landings" ayuda={<>Lo que hizo la gente en las landings del cliente (visitas, formularios, clics a WhatsApp), con cuántas personas distintas lo hicieron.</>}>
            <p className="muted small">Incluye visitas que parecen robots; la sección Web las saca.</p>
            <TablaEventos r={eventos} />
          </Bloque>
        </>
      )}
    </div>
  );
}

function Estado<T>({ r, vacio, children }: { r: Respuesta<T[]> | null; vacio: string; children: (d: T[]) => ReactNode }) {
  if (r === null) return <Vacio>Cargando…</Vacio>;
  if (r.error) return <div className="banner error">{r.error}</div>;
  if (!r.data) return <div className="banner warn">{r.warning || "El CRM no devolvió datos."}</div>;
  return (
    <>
      {r.warning && <div className="banner warn">{r.warning}</div>}
      {r.data.length === 0 ? <Vacio>{vacio}</Vacio> : children(r.data)}
    </>
  );
}

function TablaVideo({ r }: { r: Respuesta<FilaVideo[]> | null }) {
  return (
    <Estado r={r} vacio="No hay anuncios con datos en este período. Probá con un período más largo o revisá en el CRM que la sincronización de Meta esté al día.">
      {(filas) => (
        <div className="table-scroll-x">
          <table className="dense">
            <thead>
              <tr>
                <th>Anuncio</th>
                <th>Comunidad</th>
                <th className="num">Inversión</th>
                <th className="num">Impresiones</th>
                <th className="num">Conversaciones</th>
                <th className="num">Hook rate</th>
                <th className="num">Hold rate</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={`${f.adId}-${f.comunidad}`}>
                  <td title={f.campana}>{f.anuncio}</td>
                  <td>{f.comunidad || "—"}</td>
                  <td className="num">{formatoPesos(f.inversion)}</td>
                  <td className="num">{formatoNumero(f.impresiones)}</td>
                  <td className="num">{formatoNumero(f.conversaciones)}</td>
                  <td className="num">{formatoPorcentaje(f.hook)}</td>
                  <td className="num">{formatoPorcentaje(f.hold)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Estado>
  );
}

function TablaEmbudo({ r }: { r: Respuesta<PasoEmbudo[]> | null }) {
  return (
    <Estado r={r} vacio="Este cliente todavía no tiene un embudo armado para el período. Si esperabas verlo, revisá en el CRM que tenga landings cargadas.">
      {(pasos) => (
        <div className="table-scroll-x">
          <table className="dense">
            <thead>
              <tr>
                <th>Paso</th>
                <th className="num">Valor</th>
                <th>De dónde sale</th>
                <th>Nota</th>
              </tr>
            </thead>
            <tbody>
              {pasos.map((p) => (
                <tr key={p.orden + p.etiqueta}>
                  <td>{p.etiqueta}</td>
                  <td className="num">{formatoNumero(p.valor)}</td>
                  <td>{p.fuente || "—"}</td>
                  <td>{p.nota || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Estado>
  );
}

function TablaEventos({ r }: { r: Respuesta<FilaEvento[]> | null }) {
  return (
    <Estado r={r} vacio="No hubo eventos de landings en este período. Probá con un período más largo.">
      {(filas) => (
        <div className="table-scroll-x">
          <table className="dense">
            <thead>
              <tr>
                <th>Landing</th>
                <th>Evento</th>
                <th>Destino</th>
                <th className="num">Eventos</th>
                <th className="num">Visitantes</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f, i) => (
                <tr key={`${f.landing}-${f.evento}-${f.destino}-${i}`}>
                  <td>{f.landing || "—"}</td>
                  <td title={f.evento}>{etiquetaEvento(f.evento)}</td>
                  <td title={f.destino || undefined}>{etiquetaDestino(f.evento, f.destino) || "—"}</td>
                  <td className="num">{formatoNumero(f.eventos)}</td>
                  <td className="num">{formatoNumero(f.visitantes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Estado>
  );
}
