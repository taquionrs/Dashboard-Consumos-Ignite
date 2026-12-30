/**
 * Biblioteca de Pulso: la lista de documentos de documentación (PDF) que se abren desde el menú.
 *
 * Regla: UNA ficha por cada archivo de la carpeta `biblioteca/` y UN archivo por cada ficha (lo verifica tests/biblioteca.test.ts).
 * Para sumar un documento: copiá el PDF en `biblioteca/<categoría>/` y agregá su ficha acá abajo. Para reemplazarlo por una versión nueva:
 * agregá la ficha nueva con la misma `serie` y pasá la anterior a `vigente: false`: la pantalla muestra solo la vigente.
 * Si otro documento lo reemplaza, poné `reemplazadoPor` en la vigente y la serie entera deja de mostrarse.
 *
 * Los archivos NO están en `public/`: se sirven por /api/biblioteca/<id>, que exige sesión de Pulso (lo mismo que el resto).
 * Sin dependencias del navegador ni del servidor: la usan la pantalla, la ruta y las pruebas.
 */

export type CategoriaKey = "como-usar" | "criterios" | "web" | "reportes" | "tecnica";

export const CATEGORIAS: { key: CategoriaKey; titulo: string; detalle: string }[] = [
  { key: "como-usar", titulo: "Cómo usar Pulso", detalle: "Guías paso a paso para el equipo." },
  { key: "criterios", titulo: "Criterios y definiciones", detalle: "Qué significa cada métrica y cuándo algo es bueno o malo." },
  { key: "web", titulo: "Web y landings", detalle: "Medición de las landings: UTMs, reportes, conexión de datos y pedidos de mejora." },
  { key: "reportes", titulo: "Reportes de referencia", detalle: "Informes de pauta ya entregados, como modelo del nivel de análisis que buscamos." },
  { key: "tecnica", titulo: "Documentación técnica", detalle: "Cómo funcionan por dentro las partes más delicadas de Pulso." },
];

export interface Documento {
  /** Estable y único: forma parte del link (/api/biblioteca/<id>). No se cambia una vez publicado. */
  id: string;
  titulo: string;
  /** Una línea: para qué sirve. */
  descripcion: string;
  categoria: CategoriaKey;
  /** Documentos de la misma serie son versiones del mismo documento; en la pantalla se muestra solo la vigente. */
  serie: string;
  version: string;
  /** AAAA-MM-DD. */
  fecha: string;
  /** Ruta dentro de `biblioteca/`. */
  archivo: string;
  vigente: boolean;
  /** Id del documento que lo dejó viejo: la serie ya no se muestra. */
  reemplazadoPor?: string;
}

export const DOCUMENTOS: Documento[] = [
  // Cómo usar Pulso
  { id: "guia-de-uso-del-equipo", titulo: "Pulso Ignite sin vueltas: guía de uso", descripcion: "Cómo seguir el gasto, el rendimiento y las alertas de la pauta, paso a paso y sin conocimientos técnicos.", categoria: "como-usar", serie: "guia-de-uso", version: "Vista previa", fecha: "2026-10-07", archivo: "como-usar/guia-de-uso-del-equipo.pdf", vigente: true },
  { id: "carga-de-proyectados-por-campana", titulo: "Instructivo: carga de proyectados por campaña", descripcion: "Cómo cargar el presupuesto proyectado de cada campaña para que Pulso calcule el ritmo de consumo.", categoria: "como-usar", serie: "carga-de-proyectados", version: "V1", fecha: "2026-12-07", archivo: "como-usar/carga-de-proyectados-por-campana.pdf", vigente: true },

  { id: "tu-acceso-y-perfiles", titulo: "Tu acceso y qué ve cada perfil", descripcion: "Los niveles de acceso de Pulso, una ficha por sección y cómo pedir más acceso.", categoria: "como-usar", serie: "tu-acceso", version: "V1", fecha: "2026-12-24", archivo: "como-usar/tu-acceso-y-perfiles-v1.pdf", vigente: true },
  // Criterios y definiciones
  { id: "criterios-de-bueno-y-malo-por-metrica", titulo: "Criterios de bueno y malo por métrica", descripcion: "Con qué valor una métrica se considera buena, regular o mala, y qué hacer en cada caso.", categoria: "criterios", serie: "criterios-metricas", version: "V1", fecha: "2026-12-07", archivo: "criterios/criterios-de-bueno-y-malo-por-metrica-v1.pdf", vigente: true },
  { id: "eventos-de-las-landings-v2", titulo: "Eventos de las landings: definición", descripcion: "Qué evento mide cada landing, cuándo se dispara y los tres niveles propuestos (atención, interés, conversión).", categoria: "criterios", serie: "eventos-de-las-landings", version: "V2", fecha: "2026-12-16", archivo: "criterios/eventos-de-las-landings-v2.pdf", vigente: true, reemplazadoPor: "medicion-de-las-landings" },
  { id: "eventos-de-las-landings-v1", titulo: "Eventos de las landings: definición", descripcion: "Primera versión de la definición de eventos.", categoria: "criterios", serie: "eventos-de-las-landings", version: "V1", fecha: "2026-12-16", archivo: "criterios/eventos-de-las-landings-v1.pdf", vigente: false },
  { id: "eventos-de-medicion-2026-12-04", titulo: "Eventos de medición de las landings", descripcion: "Primer relevamiento de qué se mide y dónde queda guardado (datos al 4/12/2026).", categoria: "criterios", serie: "eventos-de-las-landings", version: "4/12/2026", fecha: "2026-12-07", archivo: "criterios/eventos-de-medicion-2026-12-04.pdf", vigente: false },

  // Web y landings
  { id: "medicion-de-las-landings", titulo: "Medición de las landings con Google y Pulso", descripcion: "Qué se mide en las landings, dónde se mira y qué hacer si algo falla.", categoria: "web", serie: "medicion-de-las-landings", version: "V5", fecha: "2026-12-30", archivo: "web/medicion-de-las-landings-v5.pdf", vigente: true },
  { id: "plan-de-utms-de-las-landings", titulo: "Plan de UTMs de las landings", descripcion: "Cómo etiquetar cada link (fuente, medio, campaña) para saber de dónde llega cada visita.", categoria: "web", serie: "plan-de-utms", version: "V1", fecha: "2026-12-02", archivo: "web/plan-de-utms-de-las-landings.pdf", vigente: true },
  { id: "niveles-de-reportes-del-panel", titulo: "Niveles de reportes del panel de admin", descripcion: "Qué nivel de detalle tiene cada reporte de las landings y para quién es.", categoria: "web", serie: "niveles-de-reportes", version: "V1", fecha: "2026-12-02", archivo: "web/niveles-de-reportes-del-panel.pdf", vigente: true },
  { id: "debate-ga4-vs-eventos-propios", titulo: "Debate: GA4 contra eventos propios", descripcion: "Por qué se midió con eventos propios además de Google Analytics, y qué se pierde y se gana con cada uno.", categoria: "web", serie: "debate-ga4", version: "V1", fecha: "2026-12-02", archivo: "web/debate-ga4-vs-eventos-propios.pdf", vigente: true },
  { id: "conectar-supabase-a-las-landings", titulo: "Instructivo: conectar Supabase a las landings", descripcion: "Pasos para que las landings y el panel guarden y lean los eventos en la base de datos.", categoria: "web", serie: "conectar-supabase", version: "V1", fecha: "2026-12-02", archivo: "web/conectar-supabase-a-las-landings.pdf", vigente: true },
  { id: "landings-feedback-2-0-checklist", titulo: "Landings: feedback 2.0, checklist de implementación", descripcion: "Los pedidos de mejora de las landings (67 puntos) y el estado de cada uno.", categoria: "web", serie: "landings-feedback-2-0", version: "Final", fecha: "2026-12-15", archivo: "web/landings-feedback-2-0-checklist-final.pdf", vigente: true },

  // Reportes de referencia
  { id: "reporte-el-enjambre-tofu-2026-12", titulo: "Reporte de pauta: El Enjambre, crecimiento TOFU (1 al 14 de diciembre)", descripcion: "El modelo de reporte con Hook rate y Hold rate por anuncio, del que sale el análisis de creatividades de Pulso.", categoria: "reportes", serie: "reporte-el-enjambre", version: "Dic 2026", fecha: "2026-12-14", archivo: "reportes/reporte-el-enjambre-tofu-2026-12-01-al-14.pdf", vigente: true },
  { id: "reporte-la-escapada-meta-ads-2026-11", titulo: "Reporte de pauta: La Escapada, Meta Ads de noviembre", descripcion: "Primeros 11 días de pauta (20 al 30/11), campañas de awareness e interacción.", categoria: "reportes", serie: "reporte-la-escapada", version: "Nov 2026", fecha: "2026-12-16", archivo: "reportes/reporte-la-escapada-meta-ads-2026-11.pdf", vigente: true },

  // Documentación técnica
  { id: "compartir-con-clientes", titulo: "Compartir con clientes (link sin login)", descripcion: "Cómo se crea, copia y desactiva un link para clientes, qué ve el cliente y qué reglas tiene.", categoria: "tecnica", serie: "compartir-con-clientes", version: "V1", fecha: "2026-12-17", archivo: "tecnica/compartir-con-clientes-v1.pdf", vigente: true },
  { id: "creatividades-y-segmentacion", titulo: "Creatividades y segmentación (Meta)", descripcion: "La tabla de creatividades con Hook y Hold rate, «Qué hacer» y la segmentación solo interna.", categoria: "tecnica", serie: "creatividades-y-segmentacion", version: "V1", fecha: "2026-12-17", archivo: "tecnica/creatividades-y-segmentacion-v1.pdf", vigente: true },
];

export const documentoPorId = (id: string): Documento | undefined => DOCUMENTOS.find((d) => d.id === id);

/** Los documentos de una categoría agrupados por serie: la versión vigente y sus anteriores (la más nueva primero). */
export function seriesDe(categoria: CategoriaKey): { vigente: Documento; anteriores: Documento[] }[] {
  const grupos = new Map<string, Documento[]>();
  for (const d of DOCUMENTOS.filter((x) => x.categoria === categoria)) grupos.set(d.serie, [...(grupos.get(d.serie) ?? []), d]);
  return [...grupos.values()]
    .map((docs) => {
      const vigente = docs.find((d) => d.vigente) ?? docs[0];
      const anteriores = docs.filter((d) => d !== vigente).sort((a, b) => b.fecha.localeCompare(a.fecha));
      return { vigente, anteriores };
    })
    .sort((a, b) => b.vigente.fecha.localeCompare(a.vigente.fecha));
}

/** Lo que muestra la pantalla: la última versión de cada documento que sigue en uso. */
export const visiblesDe = (categoria: CategoriaKey): Documento[] => seriesDe(categoria).map((s) => s.vigente).filter((d) => !d.reemplazadoPor);

/** Problemas de la lista (vacía si está bien): ids repetidos, series sin vigente o con más de una, categorías que no existen. */
export function revisarDocumentos(docs: Documento[] = DOCUMENTOS): string[] {
  const errores: string[] = [];
  const ids = new Set<string>();
  const archivos = new Set<string>();
  for (const d of docs) {
    if (!/^[a-z0-9-]+$/.test(d.id)) errores.push(`id inválido: ${d.id}`);
    if (ids.has(d.id)) errores.push(`id repetido: ${d.id}`);
    ids.add(d.id);
    if (archivos.has(d.archivo)) errores.push(`archivo repetido: ${d.archivo}`);
    archivos.add(d.archivo);
    if (!CATEGORIAS.some((c) => c.key === d.categoria)) errores.push(`categoría inexistente en ${d.id}`);
    if (!d.archivo.startsWith(d.categoria + "/") || d.archivo.includes("..")) errores.push(`el archivo de ${d.id} no está en la carpeta de su categoría`);
    if (d.reemplazadoPor && !docs.some((x) => x.id === d.reemplazadoPor && x.vigente)) errores.push(`el reemplazo de ${d.id} no existe o no es vigente`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) errores.push(`fecha inválida en ${d.id}`);
  }
  for (const serie of new Set(docs.map((d) => d.serie))) {
    const n = docs.filter((d) => d.serie === serie && d.vigente).length;
    if (n !== 1) errores.push(`la serie ${serie} tiene ${n} versiones vigentes (tiene que haber exactamente una)`);
  }
  return errores;
}
