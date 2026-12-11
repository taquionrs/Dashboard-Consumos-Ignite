"use client";

import { useState } from "react";
import CreatividadesCard from "./CreatividadesCard";
import { PERIODOS_COMPARTIDOS, type PeriodoCompartido } from "@/lib/compartirCore";

/**
 * Pantalla que ve el cliente con su link (/compartido/<código>): solo la tabla de creatividades de Meta de su cuenta o sus campañas,
 * con tres períodos para elegir. Sin menú ni acceso a nada más de Pulso. Ver lib/compartirCore.ts.
 */
export default function CompartidoView({ token, etiqueta }: { token: string; etiqueta: string }) {
  const [periodo, setPeriodo] = useState<PeriodoCompartido>("month");
  return (
    <div className="wrap">
      <header style={{ display: "flex", alignItems: "center", gap: 12, margin: "6px 0 18px" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/taquion-isotipo.png" alt="" width={34} height={34} />
        <div>
          <div className="eyebrow" style={{ margin: 0 }}>Taquión · Resultados de pauta</div>
          {etiqueta && <h1 style={{ margin: 0, fontSize: 22 }}>{etiqueta}</h1>}
        </div>
      </header>

      <div className="chip-row" role="group" aria-label="Período" style={{ marginBottom: 14 }}>
        {PERIODOS_COMPARTIDOS.map((p) => (
          <button key={p.key} type="button" className="chip" aria-pressed={periodo === p.key} onClick={() => setPeriodo(p.key)}>
            {p.label}
          </button>
        ))}
      </div>

      <CreatividadesCard ruta={`/api/compartido/${token}/creatividades`} rangeQs={`periodo=${periodo}`} titulo="Creatividades" sufijo="" publico />

      <footer className="foot">
        <span>Datos de Meta Ads, actualizados cada 5 minutos.</span>
      </footer>
    </div>
  );
}
