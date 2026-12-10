"use client";
import { useEffect, useState } from "react";
import type { Landing } from "@/lib/web/catalog";
import RecomendadorCopy from "@/app/components/web-tests/RecomendadorCopy";

export default function ExperimentForm({ landings, action, error }: { landings: Landing[]; action: (f: FormData) => void; error?: string }) {
  const [landingSlug, setLanding] = useState(landings[0].slug);
  const landing = landings.find((l) => l.slug === landingSlug)!;
  const [slotKey, setSlot] = useState(landing.slots[0].key);
  const slot = landing.slots.find((s) => s.key === slotKey) ?? landing.slots[0];
  const [share, setShare] = useState(50);
  const [duracion, setDuracion] = useState("14");
  const [valueB, setValueB] = useState(slot.default);
  const [goal, setGoal] = useState("any_click|");
  // Al cambiar de landing o de lugar, la versión B vuelve al texto actual de ese lugar
  useEffect(() => { setValueB(slot.default); }, [slot.key, landingSlug]); // eslint-disable-line react-hooks/exhaustive-deps
  const manana = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const changeLanding = (v: string) => {
    setLanding(v);
    setSlot(landings.find((l) => l.slug === v)!.slots[0].key);
    setGoal("any_click|");
  };

  return (
    <form action={action} className="stack">
      {error && <p className="err">{error}</p>}

      <label className="field">Nombre del test
        <input type="text" name="name" placeholder="Ej.: Texto del botón de WhatsApp" required />
        <span className="hint">Para reconocerlo después en la lista.</span>
      </label>

      <div className="row2">
        <label className="field">Landing
          <select name="landing" value={landingSlug} onChange={(e) => changeLanding(e.target.value)}>
            {landings.map((l) => <option key={l.slug} value={l.slug}>{l.name}</option>)}
          </select>
        </label>
        <label className="field">¿Qué querés probar?
          <select name="slot" value={slot.key} onChange={(e) => setSlot(e.target.value)}>
            {landing.slots.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
      </div>

      <div className="row2">
        <div className="field">Versión A (la actual)
          <div className="variant control"><b>A</b>Original<q>{slot.type === "choice" ? slot.options?.find((o) => o.value === slot.default)?.label : slot.default}</q></div>
        </div>
        <label className="field">Versión B (la nueva)
          {slot.type === "choice" ? (
            <select name="valueB" key={slot.key} defaultValue={slot.options?.find((o) => o.value !== slot.default)?.value}>
              {slot.options?.filter((o) => o.value !== slot.default).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ) : slot.type === "multiline" ? (
            <textarea name="valueB" key={slot.key} value={valueB} onChange={(e) => setValueB(e.target.value)} required />
          ) : (
            <input type="text" name="valueB" key={slot.key} value={valueB} onChange={(e) => setValueB(e.target.value)} required />
          )}
          {slot.help && <span className="hint">{slot.help}</span>}
        </label>
      </div>

      {slot.type !== "choice" && <RecomendadorCopy marca={landingSlug} slotKey={slot.key} original={slot.default} meta={goal.split("|")[0]} onUsar={setValueB} />}

      <label className="field">¿Qué querés mejorar? (la meta)
        <select name="goal" value={goal} onChange={(e) => setGoal(e.target.value)}>
          {landing.goals.map((g) => <option key={`${g.event}|${g.target ?? ""}`} value={`${g.event}|${g.target ?? ""}`}>{g.label}</option>)}
        </select>
        <span className="hint">Gana la versión que logre que más visitantes lo hagan.</span>
      </label>

      <label className="field">Qué porcentaje de la gente ve la versión B: {share} %
        <input type="range" name="shareB" min={10} max={90} step={5} value={share} onChange={(e) => setShare(Number(e.target.value))} />
        <span className="hint">Lo más justo y rápido es 50 %. El resto ve la versión A.</span>
      </label>

      <div className="row2">
        <label className="field">¿Cuánto va a durar?
          <select name="duracion" value={duracion} onChange={(e) => setDuracion(e.target.value)}>
            <option value="7">7 días</option>
            <option value="14">14 días (recomendado)</option>
            <option value="21">21 días</option>
            <option value="28">28 días</option>
            <option value="fecha">Hasta una fecha que elijo</option>
          </select>
          <span className="hint">La cuenta regresiva arranca cuando apretás “Iniciar”. Al llegar a cero, el test queda “Listo para decidir”: no cambia nada solo.</span>
        </label>
        {duracion === "fecha" && (
          <label className="field">Fecha de fin
            <input type="date" name="fechaFin" min={manana} required />
            <span className="hint">Termina al final de ese día.</span>
          </label>
        )}
      </div>

      <label className="field">¿Por qué creés que B va a funcionar? (opcional)
        <textarea name="hypothesis" placeholder="Ej.: Un texto más directo anima a más gente a tocar." />
      </label>

      <div className="actions">
        <button className="btn primary" type="submit">Guardar como borrador</button>
        <span className="muted small">No se publica hasta que aprietes “Iniciar” en el test.</span>
      </div>
    </form>
  );
}
