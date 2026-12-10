/**
 * PERFILES DE MARCA para el recomendador de copys.
 *
 * Cada marca tiene su voz, su vocabulario y un banco de fragmentos escritos a mano. El motor no inventa frases: combina
 * estos fragmentos (y el texto de la versión A) con las recetas de criterios.ts. Por eso la calidad de las sugerencias
 * depende de la calidad de este banco: sumar buenos fragmentos es la forma de mejorar el recomendador.
 *
 * Reglas para escribir un fragmento (ver docs/how-to/agregar-una-marca-o-fragmentos-al-recomendador.md):
 *  - Oración completa y gramatical por sí sola (el motor no conjuga ni concuerda: solo une).
 *  - Voseo. Sin números, sin pruebas sociales y sin promesas que no se puedan cumplir.
 *  - Las colas empiezan en minúscula (se pegan a un núcleo); todo lo demás empieza con mayúscula.
 *  - Si dice algo que hay que comprobar antes de publicar, completá `verificar`.
 */
import type { Etiqueta, Fragmento, Marca, Rol, Tipo } from "./tipos";

/** Tipos donde sirve cada rol, salvo que el fragmento diga otra cosa. */
const TIPOS_POR_ROL: Record<Rol, Tipo[]> = {
  apertura: ["titulo", "bajada", "kicker", "frase"],
  pregunta: ["titulo", "rotulo", "frase", "kicker", "bajada"],
  promesa: ["titulo", "bajada", "rotulo", "sello", "frase", "boton_hint", "kicker"],
  nucleo: ["bajada", "cta", "boton_hint"],
  cola: ["bajada", "cta", "boton_hint", "kicker"],
  cierre: ["titulo", "frase", "bajada"],
};

const f = (rol: Rol, t: string, tags: Etiqueta[], extra: { tipos?: Tipo[]; verificar?: string } = {}): Fragmento => ({ t, rol, tags, tipos: extra.tipos ?? TIPOS_POR_ROL[rol], verificar: extra.verificar });

// ------------------------------------------------------------------------------------------------------------------
const CORTADO: Marca = {
  slug: "cortado-en-jarrito",
  nombre: "Cortado en Jarrito",
  voz: "Cálida, curiosa y barrial. Cuenta historias de personas reales con preguntas simples; suena a charla en la vereda, no a medio.",
  publico: "Vecinas y vecinos de Palermo, Villa Devoto y Boedo con ganas de conocer su barrio y su gente.",
  palabras: ["barrio", "historias", "vecinos", "calle", "charla", "cuadra", "cortado", "jarrito", "comunidad", "whatsapp"],
  evitar: ["audiencia", "contenido", "usuarios", "seguidores", "monetizar", "target"],
  fragmentos: [
    f("pregunta", "¿De qué barrio sos?", ["curiosidad", "identidad"]),
    f("pregunta", "¿Qué historia tiene tu barrio?", ["curiosidad", "identidad"]),
    f("pregunta", "¿Quién vive en tu cuadra?", ["curiosidad", "concreto"]),
    f("pregunta", "¿Conocés las historias de tu barrio?", ["curiosidad", "identidad"]),
    f("apertura", "Si sos del barrio,", ["identidad"]),
    f("apertura", "Tu barrio tiene historias.", ["identidad", "concreto"]),
    f("apertura", "Entre vecinos,", ["identidad", "emocion"]),
    f("apertura", "Charlas en la calle:", ["concreto"]),
    f("promesa", "Las historias de las personas de cada barrio", ["concreto", "beneficio"]),
    f("promesa", "Charlas en la calle con quienes viven el barrio", ["concreto"]),
    f("promesa", "Historias de barrio, contadas por sus vecinos", ["concreto", "emocion"]),
    f("promesa", "Entrevistas en la calle", ["concreto"], { tipos: ["sello", "rotulo", "boton_hint"] }),
    f("promesa", "Historias de barrio", ["concreto", "emocion"], { tipos: ["sello", "rotulo", "boton_hint"] }),
    f("promesa", "Charlas en la calle", ["concreto"], { tipos: ["sello", "rotulo", "boton_hint"] }),
    f("promesa", "Vecinos y sus historias", ["concreto", "identidad"], { tipos: ["sello", "rotulo", "boton_hint"] }),
    f("promesa", "Buenos Aires, barrio por barrio", ["concreto", "identidad"]),
    f("promesa", "Todos tenemos una historia para contar", ["emocion", "identidad"]),
    f("promesa", "Las entrevistas completas", ["concreto"], { tipos: ["boton_hint", "rotulo"] }),
    f("promesa", "Charlas en la calle, en un ratito", ["concreto", "friccion"], { tipos: ["boton_hint"] }),
    f("nucleo", "Sumate a la comunidad de WhatsApp de tu barrio", ["accion", "identidad", "concreto"]),
    f("nucleo", "Sumate al grupo de WhatsApp de tu barrio", ["accion", "identidad", "concreto"]),
    f("nucleo", "Entrá al grupo de tu barrio", ["accion", "identidad"]),
    f("nucleo", "Unite a la comunidad de tu barrio", ["accion", "identidad"]),
    f("nucleo", "Sumate por WhatsApp", ["accion", "friccion"]),
    f("nucleo", "Entrá a la comunidad por WhatsApp", ["accion", "concreto"]),
    f("nucleo", "Quiero entrar al grupo de mi barrio", ["accion", "identidad"], { tipos: ["cta"] }),
    f("cola", "y conocé a tus vecinos", ["beneficio", "emocion"]),
    f("cola", "y enterate de las nuevas historias", ["beneficio", "concreto"]),
    f("cola", "en un toque", ["friccion"]),
    f("cola", "sin vueltas", ["friccion"]),
    f("cola", "y sé parte de la charla", ["emocion", "beneficio"]),
    f("cola", "y compartí la tuya", ["emocion", "accion"]),
    f("cierre", "La medida justa para contar historias.", ["emocion", "concreto"]),
    f("cierre", "Una pregunta y alguien con ganas de responderla.", ["curiosidad", "emocion"]),
    f("cierre", "La ciudad se cuenta desde las personas.", ["emocion"]),
    f("cierre", "Buenos Aires está lleno de historias.", ["concreto", "emocion"]),
  ],
};

// ------------------------------------------------------------------------------------------------------------------
const ESCAPADA: Marca = {
  slug: "la-escapada",
  nombre: "La Escapada",
  voz: "Aventurera pero cercana y optimista. Invita a salir sin grandes producciones: lugares a mano, ganas y un mate.",
  publico: "Personas con ganas de salir de la rutina por un día o un fin de semana, sin irse lejos ni gastar de más.",
  palabras: ["escapada", "escapate", "finde", "ruta", "camino", "destino", "ganas", "provincia", "viaje", "salir"],
  evitar: ["lujo", "turistas", "paquete", "paquetes", "all inclusive", "premium"],
  fragmentos: [
    f("pregunta", "¿Para dónde escapamos esta vez?", ["curiosidad", "accion"]),
    f("pregunta", "¿Cuál es tu próxima escapada?", ["curiosidad", "identidad"]),
    f("pregunta", "¿Hace cuánto no te escapás?", ["curiosidad", "identidad", "emocion"]),
    f("pregunta", "¿Y si te escapás este finde?", ["curiosidad", "accion"]),
    f("apertura", "Más cerca de lo que pensás:", ["concreto"]),
    f("apertura", "Sin ir muy lejos,", ["concreto", "beneficio"]),
    f("apertura", "Si tenés ganas de salir,", ["identidad"]),
    f("apertura", "Para este fin de semana,", ["concreto"]),
    f("promesa", "Hay una escapada esperándote más cerca de lo que vos pensás", ["concreto", "emocion"]),
    f("promesa", "Escapadas para hacer en un finde", ["concreto"]),
    f("promesa", "Lugares cerca para redescubrir", ["concreto", "emocion"]),
    f("promesa", "Las escapadas, completas y en video", ["concreto"], { tipos: ["boton_hint", "rotulo", "bajada"] }),
    f("promesa", "Escapadas en un ratito", ["concreto", "friccion"], { tipos: ["boton_hint", "sello"] }),
    f("promesa", "Postales y novedades", ["concreto"], { tipos: ["boton_hint"] }),
    f("promesa", "Descubrí tu propia provincia", ["emocion", "accion"]),
    f("nucleo", "Escapate con nosotros", ["accion", "emocion"]),
    f("nucleo", "Mirá la escapada completa", ["accion", "concreto"]),
    f("nucleo", "Mirá los capítulos en YouTube", ["accion", "concreto"]),
    f("nucleo", "Seguinos y elegí tu próxima escapada", ["accion", "beneficio"]),
    f("nucleo", "Sumate a la comunidad", ["accion", "identidad"]),
    f("nucleo", "Descubrí adónde ir este finde", ["accion", "beneficio"]),
    f("cola", "y elegí adónde ir", ["beneficio", "accion"]),
    f("cola", "y anotate la próxima", ["accion"]),
    f("cola", "en un ratito", ["friccion"]),
    f("cola", "y viajá desde el sillón", ["emocion"]),
    f("cierre", "Escaparse también es descubrir tu propia provincia.", ["emocion"]),
    f("cierre", "Más cerca de lo que pensás.", ["concreto", "emocion"]),
    f("cierre", "Tu próxima escapada empieza acá.", ["accion", "concreto"]),
  ],
};

// ------------------------------------------------------------------------------------------------------------------
const ENJAMBRE: Marca = {
  slug: "el-enjambre",
  nombre: "El Enjambre",
  voz: "Reflexiva, humilde y sin humo. Prefiere una buena pregunta a una respuesta armada: “no sé” es una respuesta válida.",
  publico: "Personas que trabajan, lideran o simplemente viven con la inteligencia artificial y quieren entenderla sin alarmismo ni tecnicismos.",
  palabras: ["conversación", "ia", "preguntas", "juntos", "personas", "enjambre", "humana", "pensar", "entender"],
  evitar: ["revolución", "revolucionario", "disrupción", "disruptivo", "futurología", "hackear", "secreto", "secretos", "truco", "trucos"],
  fragmentos: [
    f("pregunta", "¿Y si hablamos de la IA como personas?", ["curiosidad", "emocion"]),
    f("pregunta", "¿Qué cambia con la IA, de verdad?", ["curiosidad"]),
    f("pregunta", "¿Cómo cambia la IA tu forma de trabajar?", ["curiosidad", "identidad"]),
    f("pregunta", "¿Qué nos preguntamos hoy sobre la IA?", ["curiosidad"]),
    f("apertura", "Sin humo:", ["concreto"]),
    f("apertura", "Entre personas,", ["identidad", "emocion"]),
    f("apertura", "Una conversación distinta:", ["concreto"]),
    f("apertura", "Para quienes preguntan primero:", ["identidad"]),
    f("promesa", "Una conversación más humana sobre la IA", ["concreto", "emocion"]),
    f("promesa", "Conversaciones reales sobre la IA, sin humo", ["concreto", "beneficio"]),
    f("promesa", "La IA, explicada entre personas", ["concreto", "beneficio"]),
    f("promesa", "Preguntas antes que respuestas armadas", ["concreto", "emocion"]),
    f("promesa", "Dirección y distancia, sin futurología", ["concreto"], { tipos: ["bajada", "frase", "kicker"] }),
    f("promesa", "Conversaciones sobre IA", ["concreto"], { tipos: ["sello", "rotulo", "boton_hint"] }),
    f("promesa", "IA sin humo", ["concreto", "beneficio"], { tipos: ["sello", "rotulo", "boton_hint"] }),
    f("promesa", "La IA, entre personas", ["concreto", "emocion"], { tipos: ["sello", "rotulo", "boton_hint"] }),
    f("nucleo", "Seguinos y sumate al Enjambre", ["accion", "identidad"]),
    f("nucleo", "Sumate a la conversación", ["accion", "identidad"]),
    f("nucleo", "Escuchá la conversación", ["accion", "concreto"]),
    f("nucleo", "Mirá el último capítulo", ["accion", "concreto"]),
    f("nucleo", "Sumate al Enjambre", ["accion", "identidad"]),
    f("cola", "y pensemos juntos", ["emocion", "identidad"]),
    f("cola", "y sumá tu pregunta", ["accion", "emocion"]),
    f("cola", "sin tecnicismos", ["beneficio", "friccion"], { verificar: "Que el contenido realmente evite los tecnicismos." }),
    f("cola", "a tu ritmo", ["friccion", "beneficio"]),
    f("cierre", "Nadie sabe todo. Juntos sabemos a dónde ir.", ["emocion", "identidad"]),
    f("cierre", "La inteligencia nunca fue de uno solo.", ["emocion"]),
    f("cierre", "“No sé” es una respuesta válida. A veces, la mejor.", ["emocion"]),
  ],
};

// ------------------------------------------------------------------------------------------------------------------
const COMUNIDAD: Marca = {
  slug: "la-comunidad",
  nombre: "La Comunidad",
  voz: "Cálida, directa e inspiradora, como una conversación junto al fuego: invita a escuchar y a quedarse.",
  publico: "Personas que arman, lideran o forman parte de comunidades y quieren entender el mundo desde las personas.",
  palabras: ["fuego", "comunidad", "comunidades", "escuchar", "personas", "mundo", "fogata", "voz", "historias"],
  evitar: ["algoritmo", "viral", "viralizar", "monetizar", "growth", "hackear"],
  fragmentos: [
    f("pregunta", "¿Te arrimás al fuego?", ["curiosidad", "accion"]),
    f("pregunta", "¿Qué comunidad te mueve?", ["curiosidad", "identidad"]),
    f("pregunta", "¿De qué comunidad sos?", ["curiosidad", "identidad"]),
    f("pregunta", "¿Qué escuchamos hoy junto al fuego?", ["curiosidad", "concreto"]),
    f("apertura", "Junto al fuego,", ["concreto", "emocion"]),
    f("apertura", "Para entendernos mejor,", ["beneficio"]),
    f("apertura", "Entre personas,", ["identidad", "emocion"]),
    f("apertura", "Una comunidad de comunidades:", ["concreto", "identidad"]),
    f("promesa", "La comunidad de las comunidades", ["concreto", "identidad"]),
    f("promesa", "Conversaciones junto al fuego", ["concreto", "emocion"]),
    f("promesa", "El mundo, entendido desde las personas", ["emocion", "concreto"]),
    f("promesa", "Un lugar para escuchar lo que vos tenés para decir", ["beneficio", "emocion"]),
    f("promesa", "Historias de comunidades, episodio a episodio", ["concreto"]),
    f("promesa", "Episodios completos", ["concreto"], { tipos: ["boton_hint", "rotulo"] }),
    f("promesa", "Clips cortos", ["concreto", "friccion"], { tipos: ["boton_hint"] }),
    f("nucleo", "Te esperamos junto al fuego", ["accion", "emocion"]),
    f("nucleo", "Sumate a la comunidad", ["accion", "identidad"]),
    f("nucleo", "Escuchá el último capítulo", ["accion", "concreto"]),
    f("nucleo", "Arrimate al fuego", ["accion", "emocion"]),
    f("nucleo", "Escuchá y mirá donde quieras", ["accion", "friccion"]),
    f("cola", "y quedate un rato", ["accion", "emocion"]),
    f("cola", "donde quieras", ["friccion"]),
    f("cola", "y sumá tu voz", ["accion", "emocion"]),
    f("cola", "sin vueltas", ["friccion"]),
    f("cierre", "Vivimos en un mundo, pero habitamos miles de comunidades.", ["emocion"]),
    f("cierre", "Un lugar para entendernos y escuchar lo que vos tenés para decir.", ["beneficio", "emocion"]),
    f("cierre", "Conectar comunidades es construir confianza.", ["emocion", "concreto"]),
  ],
};

export const MARCAS: Marca[] = [CORTADO, ESCAPADA, ENJAMBRE, COMUNIDAD];
export const marcaDe = (slug: string) => MARCAS.find((m) => m.slug === slug);
