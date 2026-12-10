"use client";
import { useEffect, useRef, useState } from "react";

type V = { name: string; label: string; value: string };

/**
 * Visor A | B: las versiones de un test, una al lado de la otra, con el scroll sincronizado.
 * Cada columna es la landing real en vista previa (sin registrar visitas). Brújula le manda a cada una el valor
 * de su versión y le pide que marque con un recuadro lineal destacado el lugar que cambia.
 */
export default function CompararVersiones({ url, slot, versions }: { url: string; slot: string; versions: V[] }) {
  const [dispositivo, setDispositivo] = useState<"desktop" | "mobile">("desktop");
  const [marcar, setMarcar] = useState(true);
  const [sincronizar, setSincronizar] = useState(true);
  const [listos, setListos] = useState<boolean[]>(() => versions.map(() => false));
  const [sinLugar, setSinLugar] = useState(false);
  const [ancho, setAncho] = useState(1000);
  const [demora, setDemora] = useState(false);

  const caja = useRef<HTMLDivElement>(null);
  const marcos = useRef<(HTMLIFrameElement | null)[]>([]);
  const refs = useRef({ marcar, sincronizar, versions, slot });
  refs.current = { marcar, sincronizar, versions, slot };
  const listosRef = useRef<boolean[]>(versions.map(() => false));

  const mandar = (i: number, m: Record<string, unknown>) => marcos.current[i]?.contentWindow?.postMessage(m, "*");

  // Ancho disponible, para achicar las páginas y que entren una al lado de la otra
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const fit = () => setAncho(el.clientWidth);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Mensajes de las landings: cuando están listas reciben su versión; el scroll de una se reenvía a las otras
  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      const d = ev.data;
      if (!d || typeof d !== "object") return;
      const i = marcos.current.findIndex((f) => f?.contentWindow === ev.source);
      if (i < 0) return;
      if (d.type === "brujula:ready") {
        const { versions: vs, slot: s, marcar: m } = refs.current;
        mandar(i, { type: "brujula:state", values: { [s]: vs[i].value } });
        mandar(i, { type: "brujula:diff", slots: m ? [s] : [] });
        if (Array.isArray(d.slots) && !d.slots.includes(s)) setSinLugar(true);
        listosRef.current[i] = true;
        setListos([...listosRef.current]);
      }
      if (d.type === "brujula:scroll" && typeof d.y === "number" && refs.current.sincronizar) {
        marcos.current.forEach((_, j) => { if (j !== i) mandar(j, { type: "brujula:scrollTo", y: d.y }); });
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  // Mientras alguna landing no responda, se le vuelve a preguntar (la página puede tardar en cargar)
  useEffect(() => {
    const t = setInterval(() => marcos.current.forEach((_, i) => { if (!listosRef.current[i]) mandar(i, { type: "brujula:ping" }); }), 800);
    const aviso = setTimeout(() => setDemora(true), 12000);
    return () => { clearInterval(t); clearTimeout(aviso); };
  }, []);

  // Marcar o no los cambios
  useEffect(() => {
    versions.forEach((_, i) => { if (listosRef.current[i]) mandar(i, { type: "brujula:diff", slots: marcar ? [slot] : [] }); });
  }, [marcar, slot, versions]);

  const n = versions.length;
  const marcoAncho = dispositivo === "mobile" ? 390 : 1280;
  const hueco = 16;
  const columna = Math.max(180, (ancho - hueco * (n - 1)) / n);
  const escala = Math.min(1, columna / marcoAncho);
  const altoVisible = dispositivo === "mobile" ? 720 : 640;
  const altoLogico = Math.round(altoVisible / escala);
  const todosListos = listos.every(Boolean);

  return (
    <div className="cmp">
      <div className="cmp-bar">
        <div className="lt-seg" role="tablist" aria-label="Tamaño de pantalla">
          <button type="button" className={dispositivo === "desktop" ? "on" : ""} onClick={() => setDispositivo("desktop")}>Computadora</button>
          <button type="button" className={dispositivo === "mobile" ? "on" : ""} onClick={() => setDispositivo("mobile")}>Celular</button>
        </div>
        <label className="cmp-chk"><input type="checkbox" checked={marcar} onChange={(e) => setMarcar(e.target.checked)} /> Marcar lo que cambia</label>
        <label className="cmp-chk"><input type="checkbox" checked={sincronizar} onChange={(e) => setSincronizar(e.target.checked)} /> Scroll sincronizado</label>
      </div>

      {sinLugar && <p className="cmp-aviso">No encontré en la página publicada el lugar que se prueba, así que no se puede marcar. Puede que falte publicar la landing con ese texto editable.</p>}
      {!todosListos && demora && <p className="cmp-aviso">La landing publicada todavía no tiene activado el visor: se ve la página, pero sin la versión de cada columna ni los recuadros. Hay que publicar la versión nueva de la landing.</p>}

      <div ref={caja} className="cmp-cols" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: hueco }}>
        {versions.map((v, i) => (
          <div key={v.name} className="cmp-col">
            <p className="cmp-tag"><b>{v.label}</b></p>
            <div className="cmp-marco" style={{ width: marcoAncho * escala, height: altoVisible, margin: "0 auto" }}>
              <iframe
                ref={(el) => { marcos.current[i] = el; }}
                src={url}
                title={`Landing, versión ${v.label}`}
                style={{ width: marcoAncho, height: altoLogico, transform: `scale(${escala})` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
