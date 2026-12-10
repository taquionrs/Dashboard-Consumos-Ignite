"use client";
import { useMemo, useState } from "react";
import { tipoDeLugar } from "@/lib/web/copy/criterios";
import { recomendar } from "@/lib/web/copy/motor";
import { marcaDe } from "@/lib/web/copy/marcas";

/**
 * Recomendador de versiones B: mezclas de copys armadas con los criterios de Taquion (lib/copy), sin inteligencia artificial.
 * Cada sugerencia explica por qué puntúa bien y avisa qué hay que verificar. La última palabra siempre es de la persona.
 */
export default function RecomendadorCopy({ marca, slotKey, original, meta, onUsar }: { marca: string; slotKey: string; original: string; meta: string; onUsar: (texto: string) => void }) {
  const tipo = tipoDeLugar(slotKey);
  const perfil = marcaDe(marca);
  const [abierto, setAbierto] = useState(false);
  const [semilla, setSemilla] = useState(0);
  const [incluir, setIncluir] = useState("");
  const [usada, setUsada] = useState<string | null>(null);

  const sugerencias = useMemo(
    () => (abierto && tipo && perfil ? recomendar({ marca, tipo, original, meta, semilla, incluir: incluir.trim() || undefined, cantidad: 6 }) : []),
    [abierto, tipo, perfil, marca, original, meta, semilla, incluir],
  );

  if (!tipo || !perfil) return null;

  return (
    <div className="rec">
      <div className="actions">
        <button type="button" className="btn" onClick={() => setAbierto((a) => !a)} aria-expanded={abierto}>{abierto ? "Ocultar recomendaciones" : "Recomendar versiones"}</button>
        {!abierto && <span className="muted small">Mezclas armadas con los criterios de copy de Taquion, sin IA.</span>}
      </div>

      {abierto && (
        <div className="rec-panel">
          <p className="muted small" style={{ margin: "0 0 10px" }}>
            Mezclas armadas con reglas y matemática simple, sin IA: combinan la voz de <b>{perfil.nombre}</b> con tu texto actual y se puntúan de 0 a 100 según los criterios de Taquion. Son ideas para revisar: la última palabra es tuya.
          </p>
          <div className="rec-top">
            <label className="field" style={{ flex: 1, minWidth: 220 }}>Una palabra o idea que quiero incluir (opcional)
              <input type="text" value={incluir} onChange={(e) => { setIncluir(e.target.value); setSemilla(0); }} placeholder="Ej.: vecinos, finde, conversación" />
            </label>
            <button type="button" className="btn" onClick={() => setSemilla((s) => s + 1)}>Mezclar de nuevo</button>
          </div>

          {sugerencias.length === 0 && <p className="muted small">No encontré mezclas que cumplan las reglas para este lugar. Probá con otra palabra para incluir.</p>}
          <div className="rec-list">
            {sugerencias.map((s) => (
              <div key={s.texto} className="rec-item">
                <div className="rec-head">
                  <span className={`rec-score ${s.puntaje >= 85 ? "alto" : s.puntaje >= 70 ? "medio" : "bajo"}`} title="Puntaje de 0 a 100 según los criterios de copy">{s.puntaje}</span>
                  <span className="rec-receta">{s.receta}</span>
                </div>
                <p className="rec-texto">{s.texto}</p>
                {s.razones.length > 0 && <ul className="rec-razones">{s.razones.map((r) => <li key={r}>{r}</li>)}</ul>}
                {s.alertas.map((a) => <p key={a} className="rec-alerta">{a}</p>)}
                <button type="button" className="btn sm" onClick={() => { onUsar(s.texto); setUsada(s.texto); }}>{usada === s.texto ? "Cargada en la versión B ✓" : "Usar como versión B"}</button>
              </div>
            ))}
          </div>
          <p className="muted small" style={{ margin: "10px 0 0" }}>El puntaje no predice cuál va a ganar: ordena las ideas según los criterios. Para saber cuál funciona mejor, está el test.</p>
        </div>
      )}
    </div>
  );
}
