/** El mensaje de los lunes para los líderes: la semana cerrada contra la anterior, total y por cliente. */
import { CHAT_MAX_CHARS } from "./chat";
import { hayDatos, metricasVacias, sumarMetricas, type CampanaSemana, type Metricas, type SemanaRespuesta } from "./proyectadoCore";

const plata = (n: number) => `$ ${Math.round(n).toLocaleString("es-AR")}`;
const numero = (n: number) => Math.round(n).toLocaleString("es-AR");
const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

const DATOS: { titulo: string; de: (m: Metricas) => number | null; como: (n: number) => string }[] = [
  { titulo: "Inversión", de: (m) => m.inversion, como: plata },
  { titulo: "Impresiones", de: (m) => m.impresiones, como: numero },
  { titulo: "Clics", de: (m) => m.clics, como: numero },
  { titulo: "Costo por clic", de: (m) => (m.clics ? m.inversion / m.clics : null), como: plata },
  { titulo: "Seguidores por pauta (Meta)", de: (m) => m.seguidores, como: numero },
  { titulo: "Costo por seguidor (Meta)", de: (m) => (m.seguidores ? m.inversionMeta / m.seguidores : null), como: plata },
];

/** Plataformas que además del total se detallan, si tuvieron inversión en la semana. Los seguidores por pauta son solo de Meta. */
const APARTE = [["google", "Google Ads"], ["otras", "TikTok Ads"]] as const;

function lineas(actual: Metricas, anterior: Metricas, datos = DATOS): string[] {
  const antes = hayDatos(anterior);
  return datos.map((d) => {
    const a = d.de(actual);
    const b = antes ? d.de(anterior) : null;
    const cambio = a === null || b === null || b === 0 ? "" : ` ${a >= b ? "▲" : "▼"} ${Math.abs(Math.round(((a - b) / b) * 100))}%`;
    return `• ${d.titulo}: ${a === null ? "sin dato" : d.como(a)}${cambio}`;
  });
}

function porPlataforma(campanas: CampanaSemana[]): string[] {
  return APARTE.flatMap(([columna, nombre]) => {
    const de = campanas.filter((c) => c.columna === columna);
    const actual = de.reduce((t, c) => sumarMetricas(t, c.actual), metricasVacias());
    if (!(actual.inversion > 0)) return [];
    const anterior = de.reduce((t, c) => sumarMetricas(t, c.anterior), metricasVacias());
    return [`_${nombre}_`, ...lineas(actual, anterior, DATOS.slice(0, 4))];
  });
}

/** Devuelve uno o más mensajes: Google Chat se corta si es largo, así que se parte entre clientes, nunca dentro de uno. */
export function mensajesSemanales(r: SemanaRespuesta): string[] {
  const clientes = r.clientes.filter((c) => hayDatos(c.actual));
  const titulo = `*Pauta: semana del ${ddmm(r.desde)} al ${ddmm(r.hasta)}*`;
  if (!clientes.length) return [`${titulo}\nNo tenemos datos de pauta de esa semana.`];
  // Los totales incluyen a los clientes que pautaron la semana anterior y esta no.
  const sin = r.clientes.some((c) => c.actual.seguidores === null) ? null : 0;
  const actual = r.clientes.reduce((t, c) => sumarMetricas(t, c.actual), metricasVacias(sin));
  const anterior = r.clientes.reduce((t, c) => sumarMetricas(t, c.anterior), metricasVacias(sin));
  const bloques = [
    [titulo, `Comparada con la del ${ddmm(r.anteriorDesde)} al ${ddmm(r.anteriorHasta)}.`, "", "*TOTAL*", ...lineas(actual, anterior), ...porPlataforma(r.clientes.flatMap((c) => c.campanas))],
    ...clientes.map((c) => [`*${c.nombre}*`, ...lineas(c.actual, c.anterior), ...porPlataforma(c.campanas)]),
    [...(r.warnings?.length ? ["⚠ Algún dato no se pudo leer: revisalo en Pulso."] : []), "Detalle: https://dashboard-consumos-ignite.vercel.app/proyectado"],
  ].map((b) => b.join("\n"));
  return bloques.reduce<string[]>((mensajes, b) => {
    const ultimo = mensajes[mensajes.length - 1];
    if (ultimo !== undefined && ultimo.length + b.length + 2 <= CHAT_MAX_CHARS) mensajes[mensajes.length - 1] = `${ultimo}\n\n${b}`;
    else mensajes.push(b);
    return mensajes;
  }, []);
}
