"use client";
import { useRouter, usePathname, useSearchParams } from "next/navigation";

type Opt = { value: string; label: string };

/** Filtros de landing y fechas: al cambiar uno, se recarga la página con ese filtro. */
export default function Filters({ landings, withAll = true }: { landings: Opt[]; withAll?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params.toString());
    if (v) next.set(k, v);
    else next.delete(k);
    router.push(`${path}?${next.toString()}`);
  };
  return (
    <div className="filters">
      <select aria-label="Landing" value={params.get("landing") ?? ""} onChange={(e) => set("landing", e.target.value)}>
        {withAll && <option value="">Todas las landings</option>}
        {landings.map((l) => (
          <option key={l.value} value={l.value}>{l.label}</option>
        ))}
      </select>
      <select aria-label="Período" value={params.get("range") ?? "30"} onChange={(e) => set("range", e.target.value)}>
        <option value="7">Últimos 7 días</option>
        <option value="30">Últimos 30 días</option>
        <option value="90">Últimos 90 días</option>
      </select>
    </div>
  );
}
