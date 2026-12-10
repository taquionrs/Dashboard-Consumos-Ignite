/**
 * CRITERIOS DE COPY DE TAQUION
 * ----------------------------------------------------------------------------------------------------------------
 * Esta es la fuente de verdad de cómo escribimos textos cortos (títulos, bajadas, botones, rótulos) para landings,
 * piezas y tests. Está escrita desde la práctica de agencia: marcas chicas, medianas y grandes, y canales donde casi todo
 * el tráfico llega desde el celular, de una red social, con segundos de atención.
 *
 * Lo usan dos cosas:
 *  1) El recomendador de copys de Brújula (motor.ts): estas reglas, listas y pesos son las que puntúan cada mezcla.
 *  2) Las personas: la versión para leer está en docs/reference/criterios-de-copy.md. Si cambia algo acá, cambia allá
 *     (hay una prueba que avisa si un principio de este archivo falta en la guía).
 *
 * No depende de nada de Brújula: para usarlo en otro proyecto se copia la carpeta lib/copy/.
 */
import type { Etiqueta, Meta, Rol, Tipo } from "./tipos";

// ------------------------------------------------------------------------------------------------------------------
// 1. PRINCIPIOS
// ------------------------------------------------------------------------------------------------------------------
export type Principio = { id: string; titulo: string; regla: string; porQue: string; enElMotor: string };

export const PRINCIPIOS: Principio[] = [
  {
    id: "claridad",
    titulo: "Claridad antes que ingenio",
    regla: "Si hay que elegir entre sonar inteligente y que se entienda en tres segundos, gana que se entienda.",
    porQue: "La atención en una red social se mide en segundos y con el pulgar en movimiento. Un texto que hay que descifrar es un texto que se saltea.",
    enElMotor: "Puntúa palabras cortas, oraciones breves y ausencia de jerga.",
  },
  {
    id: "un-mensaje",
    titulo: "Un lugar, un mensaje",
    regla: "Cada texto dice una sola cosa. Si hace falta decir dos, son dos textos en dos lugares.",
    porQue: "Dos mensajes en un mismo renglón se estorban: la persona se queda con ninguno.",
    enElMotor: "Limita el largo por tipo de lugar y descarta mezclas con palabras repetidas.",
  },
  {
    id: "beneficio",
    titulo: "Beneficio antes que característica",
    regla: "Primero qué gana la persona; después, cómo funciona o qué es.",
    porQue: "Nadie se suma a “un grupo de WhatsApp”; se suma a “conocer a los vecinos de su barrio”.",
    enElMotor: "Suma puntos a los fragmentos que traen un beneficio o un dato concreto.",
  },
  {
    id: "verbo",
    titulo: "Si pedís algo, empezá con un verbo",
    regla: "Los botones y los llamados a la acción arrancan con un verbo en imperativo (“Sumate”, “Escuchá”, “Entrá”).",
    porQue: "El verbo dice qué pasa al tocar. Un botón sin verbo obliga a adivinar.",
    enElMotor: "En botones y llamados a la acción puntúa que la primera palabra sea un verbo de acción.",
  },
  {
    id: "especificidad",
    titulo: "Lo concreto le gana a lo genérico",
    regla: "Nombrá el barrio, el lugar, el tema o el formato. Evitá lo que podría decir cualquier marca.",
    porQue: "“Contenido de calidad” no es de nadie; “charlas en la calle con quienes viven el barrio” es de Cortado.",
    enElMotor: "Suma puntos por vocabulario propio de la marca y por fragmentos concretos.",
  },
  {
    id: "voz",
    titulo: "Una sola voz de marca",
    regla: "Cada marca suena siempre igual: mismo trato, mismas palabras favoritas, mismas cosas que nunca diría.",
    porQue: "La consistencia es lo que hace que una marca se reconozca sin ver el logo.",
    enElMotor: "Usa el perfil de cada marca: palabras propias suman, palabras a evitar descartan.",
  },
  {
    id: "verdad",
    titulo: "No prometas lo que no se cumple",
    regla: "Sin datos inventados, sin falsa escasez, sin urgencia que no existe, sin superlativos vacíos. Si una afirmación puede no ser cierta, se verifica antes de publicar.",
    porQue: "Un clic ganado con una promesa falsa se paga con confianza perdida. En comunidades, la confianza es el producto.",
    enElMotor: "No genera números ni pruebas sociales. Descarta clichés y marca con una alerta los fragmentos que hay que verificar.",
  },
  {
    id: "persona",
    titulo: "Hablale a una persona, no a una audiencia",
    regla: "Segunda persona del singular, con voseo rioplatense (“sumate”, “escuchá”, “vos”). Nada de “estimados usuarios”.",
    porQue: "Un mensaje que parece escrito para alguien en particular se lee más; el voseo es el trato natural de nuestro público.",
    enElMotor: "Descarta formas de tuteo (“puedes”, “suma”, “tú”) y solo usa verbos en voseo.",
  },
  {
    id: "friccion",
    titulo: "Bajá la fricción del paso siguiente",
    regla: "Si ayuda, decí qué pasa al tocar y cuánto cuesta (“en un toque”, “sin vueltas”), siempre que sea verdad.",
    porQue: "La duda sobre qué viene después frena más clics que un texto aburrido.",
    enElMotor: "Suma puntos a los fragmentos de baja fricción cuando la meta es un clic o un envío.",
  },
  {
    id: "mobile",
    titulo: "Pensá en pantalla chica",
    regla: "Renglones cortos, pocas líneas, sin palabras largas que corten mal. Lo importante, al principio.",
    porQue: "Cerca del 95 % de las visitas llega desde el celular. Un título de cinco líneas es un muro.",
    enElMotor: "Fija máximo de palabras y de líneas por tipo de lugar.",
  },
  {
    id: "una-variable",
    titulo: "Un test, un cambio",
    regla: "La versión B cambia una sola cosa respecto de la A. Si cambian dos, no se sabe cuál produjo el resultado.",
    porQue: "Un test sirve para aprender; sin una sola variable, solo sirve para opinar.",
    enElMotor: "Prefiere mezclas que conservan parte de la original y descarta las que no se le parecen en nada (salvo en rótulos y bajadas de botón).",
  },
  {
    id: "diferencia",
    titulo: "Distinta, pero reconocible",
    regla: "La B tiene que cambiar algo que valga la pena medir, sin romper la marca ni el sentido de la página.",
    porQue: "Una B casi igual a la A no muestra diferencias; una B irreconocible mide otra cosa.",
    enElMotor: "Puntúa la distancia con la original: ni idéntica ni sin relación.",
  },
  {
    id: "accesible",
    titulo: "Legible para todas las personas",
    regla: "Sin mayúsculas sostenidas, sin jerga, sin signos repetidos, sin depender de emojis para entender.",
    porQue: "La accesibilidad y la claridad son la misma decisión: que el mensaje llegue a más gente.",
    enElMotor: "Penaliza palabras en mayúsculas, signos de exclamación repetidos y jerga.",
  },
];

// ------------------------------------------------------------------------------------------------------------------
// 2. LUGARES (tipos de texto): para qué sirven y cuánto pueden medir
// ------------------------------------------------------------------------------------------------------------------
export type LugarSpec = {
  tipo: Tipo;
  nombre: string;
  sirvePara: string;
  /** Límites en palabras. Fuera de [min, max] la mezcla se descarta; dentro de [idealMin, idealMax] puntúa al máximo. */
  palabras: { min: number; idealMin: number; idealMax: number; max: number };
  /** Máximo de líneas (en lugares de varias líneas). */
  lineas: number;
  /** Si el lugar admite la forma de pregunta. */
  admitePregunta: boolean;
  /** Si pide un verbo de acción al comienzo. */
  pideVerbo: boolean;
  /** Si el texto puede ser muy distinto de la original sin romper el test. */
  libre: boolean;
  evitar: string;
};

export const LUGARES: Record<Tipo, LugarSpec> = {
  titulo: { tipo: "titulo", nombre: "Título principal", sirvePara: "Decir en un golpe de vista de qué se trata.", palabras: { min: 3, idealMin: 4, idealMax: 9, max: 14 }, lineas: 3, admitePregunta: true, pideVerbo: false, libre: false, evitar: "Explicaciones, más de una idea, jerga, humo." },
  bajada: { tipo: "bajada", nombre: "Bajada o texto de apoyo", sirvePara: "Completar el título: para quién es y qué se gana.", palabras: { min: 6, idealMin: 9, idealMax: 20, max: 28 }, lineas: 2, admitePregunta: true, pideVerbo: false, libre: false, evitar: "Repetir el título con otras palabras; párrafos." },
  cta: { tipo: "cta", nombre: "Texto de un botón", sirvePara: "Decir qué pasa al tocar.", palabras: { min: 2, idealMin: 2, idealMax: 5, max: 8 }, lineas: 1, admitePregunta: false, pideVerbo: true, libre: false, evitar: "Verbos pasivos, “Enviar” a secas, “Click aquí”, preguntas." },
  boton_hint: { tipo: "boton_hint", nombre: "Bajada de un botón", sirvePara: "Aclarar qué hay detrás de un botón de red social.", palabras: { min: 2, idealMin: 3, idealMax: 6, max: 9 }, lineas: 1, admitePregunta: false, pideVerbo: false, libre: true, evitar: "Repetir el nombre de la red; frases largas que se cortan en el celular." },
  rotulo: { tipo: "rotulo", nombre: "Rótulo de sección", sirvePara: "Titular una sección (“Seguinos”, “Últimos capítulos”).", palabras: { min: 2, idealMin: 2, idealMax: 5, max: 8 }, lineas: 1, admitePregunta: true, pideVerbo: false, libre: true, evitar: "Ingenio que oculta de qué trata la sección." },
  kicker: { tipo: "kicker", nombre: "Frase corta sobre los botones", sirvePara: "Empujar suavemente hacia la acción principal.", palabras: { min: 3, idealMin: 4, idealMax: 8, max: 12 }, lineas: 1, admitePregunta: true, pideVerbo: false, libre: true, evitar: "Competir con el título; más de una idea." },
  sello: { tipo: "sello", nombre: "Sello o etiqueta", sirvePara: "Aclarar el formato en dos o tres palabras.", palabras: { min: 2, idealMin: 2, idealMax: 4, max: 6 }, lineas: 1, admitePregunta: false, pideVerbo: false, libre: true, evitar: "Frases completas." },
  frase: { tipo: "frase", nombre: "Frase de manifiesto o de slider", sirvePara: "Dejar una idea de marca para recordar.", palabras: { min: 4, idealMin: 6, idealMax: 14, max: 20 }, lineas: 2, admitePregunta: true, pideVerbo: false, libre: false, evitar: "Consignas que podrían ser de cualquier marca." },
};

/** A qué tipo de lugar corresponde cada texto editable de las landings (por la clave del lugar). Los que no figuran no se recomiendan. */
export function tipoDeLugar(clave: string): Tipo | null {
  if (/^hint_/.test(clave)) return "boton_hint";
  if (/^(cta_barrio|hero_cta)$/.test(clave)) return "cta";
  if (/^(hero_titulo|hero_tagline)$/.test(clave)) return "titulo";
  if (/^(hero_bajada|hero_lead|hero_body|hero_claim|nace_texto)$/.test(clave)) return "bajada";
  if (/^kicker$/.test(clave)) return "kicker";
  if (/^hero_sello$/.test(clave)) return "sello";
  if (/^frase_\d+$/.test(clave)) return "frase";
  if (/_(titulo|eyebrow)$/.test(clave)) return "rotulo";
  return null;
}

// ------------------------------------------------------------------------------------------------------------------
// 3. RECETAS (estructuras probadas) y cómo se arman
// ------------------------------------------------------------------------------------------------------------------
export type Receta = {
  id: string;
  nombre: string;
  /** Cuándo conviene. */
  cuando: string;
  /** Para qué tipos de lugar. */
  tipos: Tipo[];
  /** Piezas que se combinan, en orden. "base" es el texto de la versión A. */
  roles: (Rol | "base")[];
  /** Ejemplo en lenguaje de marca. */
  ejemplo: string;
  /** Riesgo a vigilar. */
  riesgo: string;
};

export const RECETAS: Receta[] = [
  { id: "promesa", nombre: "Promesa directa", cuando: "Cuando el título tiene que decir ya qué se gana.", tipos: ["titulo", "bajada", "rotulo", "sello", "frase", "boton_hint", "kicker"], roles: ["promesa"], ejemplo: "Las historias de las personas de cada barrio", riesgo: "Si es demasiado genérica, suena a cualquiera." },
  { id: "pregunta", nombre: "Pregunta que identifica", cuando: "Para que la persona se reconozca antes de leer el resto.", tipos: ["titulo", "rotulo", "frase", "kicker", "bajada"], roles: ["pregunta"], ejemplo: "¿De qué barrio sos?", riesgo: "Una pregunta que la persona no puede responder en su cabeza corta la lectura." },
  { id: "apertura-promesa", nombre: "Identidad + promesa", cuando: "Cuando hay un público claro al que hablarle primero.", tipos: ["titulo", "bajada", "kicker"], roles: ["apertura", "promesa"], ejemplo: "Si sos del barrio, charlas en la calle con quienes lo viven", riesgo: "Excluye a quien no se siente parte." },
  { id: "promesa-cierre", nombre: "Promesa + idea de marca", cuando: "Para sumar carácter sin agregar explicación.", tipos: ["titulo", "bajada", "frase"], roles: ["promesa", "cierre"], ejemplo: "Charlas en la calle. La medida justa para contar historias.", riesgo: "Dos ideas: cuidar que no compitan." },
  { id: "apertura-nucleo", nombre: "Contexto + acción", cuando: "Cuando el texto tiene que llevar a la acción con una razón.", tipos: ["bajada", "kicker"], roles: ["apertura", "nucleo"], ejemplo: "Si sos del barrio, sumate a la comunidad de WhatsApp", riesgo: "Empezar por el contexto puede demorar el verbo." },
  { id: "nucleo-cola", nombre: "Acción + beneficio", cuando: "El clásico de los botones: qué hacer y qué se gana o qué cuesta.", tipos: ["cta", "bajada", "boton_hint", "kicker"], roles: ["nucleo", "cola"], ejemplo: "Sumate al grupo de tu barrio y conocé a tus vecinos", riesgo: "Si la cola es larga, el botón deja de ser un botón." },
  { id: "nucleo", nombre: "Acción simple", cuando: "Cuando menos es más: un verbo y un destino.", tipos: ["cta", "bajada", "boton_hint"], roles: ["nucleo"], ejemplo: "Entrá al grupo de tu barrio", riesgo: "Puede quedar corta si la persona no sabe qué es el grupo." },
  { id: "promesa-nucleo", nombre: "Promesa + acción", cuando: "Para bajadas que explican y piden al mismo tiempo.", tipos: ["bajada"], roles: ["promesa", "nucleo"], ejemplo: "Historias de barrio, contadas por sus vecinos. Sumate a la comunidad", riesgo: "Largo: revisar que entre en dos líneas en el celular." },
  { id: "pregunta-nucleo", nombre: "Pregunta + acción", cuando: "Para generar curiosidad y dar el siguiente paso.", tipos: ["bajada"], roles: ["pregunta", "nucleo"], ejemplo: "¿De qué barrio sos? Sumate al grupo de tu barrio", riesgo: "Dos signos de puntuación fuertes seguidos cansan." },
  { id: "base-cola", nombre: "Tu texto + beneficio", cuando: "Para probar solo una cosa: agregarle un beneficio a lo que ya funciona.", tipos: ["cta", "bajada", "boton_hint", "kicker", "titulo"], roles: ["base", "cola"], ejemplo: "[tu texto] y conocé a tus vecinos", riesgo: "Si la original ya es larga, no entra." },
  { id: "apertura-base", nombre: "Contexto + tu texto", cuando: "Para probar solo una cosa: agregar una razón antes de lo que ya dice.", tipos: ["bajada", "titulo", "kicker", "frase"], roles: ["apertura", "base"], ejemplo: "Si sos del barrio, [tu texto]", riesgo: "Puede cambiar el sentido si la original ya tenía contexto." },
  { id: "base-cierre", nombre: "Tu texto + idea de marca", cuando: "Para darle carácter a lo que ya dice sin reescribirlo.", tipos: ["titulo", "bajada", "frase"], roles: ["base", "cierre"], ejemplo: "[tu texto] La medida justa para contar historias.", riesgo: "Largo: cuidar el máximo de líneas." },
];

// ------------------------------------------------------------------------------------------------------------------
// 4. LENGUAJE: voseo, jerga, clichés, palabras que no se tocan
// ------------------------------------------------------------------------------------------------------------------
/** Verbos de acción en voseo (imperativo). Una mezcla que empieza con uno de estos "pide" algo. */
export const VERBOS_VOSEO = [
  "sumate", "entrá", "unite", "escapate", "escuchá", "mirá", "descubrí", "seguinos", "seguí", "quedate", "probá", "conocé", "contanos",
  "elegí", "anotate", "arrimate", "compartí", "enterate", "viví", "animate", "vení", "pasá", "mandanos", "preguntá", "pensemos", "charlemos", "aprendé", "leé", "ayudanos",
];

/** Formas de tuteo que no usamos. Una mezcla que las contiene se descarta. */
export const TUTEO = ["tú", "puedes", "tienes", "quieres", "eres", "sabes", "vienes", "haz", "únete", "descubre", "escucha", "mira", "sigue", "entra", "suma", "escápate", "elige", "conoce", "regístrate", "suscríbete"];

/** Jerga y palabras de relleno corporativo. Restan claridad. */
export const JERGA = ["leverage", "seamless", "empoderar", "empodera", "sinergia", "disruptivo", "disruptiva", "ecosistema", "solución integral", "soluciones", "stakeholders", "engagement", "insight", "insights", "feedback", "onboarding", "best practices", "gamificación", "paradigma", "holístico", "next level", "game changer", "viralizar", "contenido de calidad"];

/** Clichés y superlativos vacíos. Una mezcla que los contiene se descarta (principio “verdad”). */
export const CLICHES = ["el mejor", "la mejor", "los mejores", "las mejores", "increíble", "revolucionario", "revolucionaria", "único", "única", "exclusivo", "exclusiva", "imperdible", "no te lo pierdas", "últimos lugares", "última oportunidad", "solo por hoy", "gratis", "garantizado", "100 %", "100%", "click aquí", "haz click", "clic aquí", "de calidad", "el futuro"];

/** Nombres propios y marcas que mantienen la mayúscula aunque vayan después de una coma. */
export const PROTEGIDAS = ["WhatsApp", "YouTube", "Instagram", "TikTok", "Facebook", "LinkedIn", "Spotify", "Meta", "Google", "IA", "Buenos", "Aires", "Palermo", "Boedo", "Villa", "Devoto", "Enjambre", "Escapada", "Cortado", "Jarrito", "Comunidad", "Taquion"];

// ------------------------------------------------------------------------------------------------------------------
// 5. METAS: qué tipo de mensaje ayuda a cada meta de un test
// ------------------------------------------------------------------------------------------------------------------
/** Peso de cada etiqueta según la meta del test (0 a 1). El motor premia los fragmentos que traen las etiquetas que más pesan. */
export const METAS: Record<Meta, { nombre: string; foco: string; pesos: Partial<Record<Etiqueta, number>> }> = {
  whatsapp_click: { nombre: "Clic en WhatsApp", foco: "Acción clara, bajo esfuerzo y sentido de pertenencia.", pesos: { accion: 1, friccion: 0.8, identidad: 0.7, beneficio: 0.6, concreto: 0.5 } },
  form_submit: { nombre: "Envío de un formulario", foco: "Beneficio claro y poca fricción: la persona va a dejar sus datos.", pesos: { accion: 1, friccion: 1, beneficio: 0.8, identidad: 0.5 } },
  post_click: { nombre: "Clic en un video", foco: "Curiosidad y algo concreto para ver.", pesos: { curiosidad: 1, concreto: 0.7, accion: 0.6, emocion: 0.4 } },
  click: { nombre: "Clic en una red", foco: "Acción y un destino concreto.", pesos: { accion: 1, concreto: 0.7, beneficio: 0.4 } },
  any_click: { nombre: "Cualquier clic en un botón", foco: "Acción y beneficio.", pesos: { accion: 1, beneficio: 0.7, concreto: 0.6, friccion: 0.4 } },
  scroll: { nombre: "Llegar a la mitad de la página", foco: "Curiosidad y emoción: algo que invite a seguir leyendo.", pesos: { curiosidad: 1, emocion: 0.8, identidad: 0.7, concreto: 0.5 } },
};

// ------------------------------------------------------------------------------------------------------------------
// 6. RÚBRICA: cómo se puntúa una mezcla (suman 100)
// ------------------------------------------------------------------------------------------------------------------
export const RUBRICA = [
  { id: "longitud", nombre: "Largo", peso: 18, principio: "mobile", mide: "Que entre en el lugar: dentro del rango ideal puntúa al máximo; cerca del límite, menos." },
  { id: "claridad", nombre: "Claridad", peso: 14, principio: "claridad", mide: "Palabras cortas, oraciones breves, sin jerga." },
  { id: "accion", nombre: "Acción", peso: 14, principio: "verbo", mide: "Que empiece con un verbo de acción (en botones es lo que más pesa; en títulos no se exige)." },
  { id: "beneficio", nombre: "Beneficio y concreción", peso: 14, principio: "beneficio", mide: "Que diga qué se gana o algo concreto, no algo genérico." },
  { id: "voz", nombre: "Voz de marca", peso: 12, principio: "voz", mide: "Que use palabras propias de la marca y voseo." },
  { id: "relacion", nombre: "Relación con la original", peso: 14, principio: "diferencia", mide: "Distinta pero reconocible: ni idéntica ni sin relación." },
  { id: "meta", nombre: "Ajuste a la meta", peso: 14, principio: "friccion", mide: "Que el mensaje ayude a la meta del test (clics, envíos, lectura)." },
] as const;

/** Penalizaciones sobre el puntaje (puntos). */
export const PENALIZACIONES = {
  exclamacionesRepetidas: 8,
  palabraEnMayusculas: 8,
  preguntaEnBoton: 10,
  oracionLarga: 6,
  /** Puntos extra si incluye la palabra o idea que pidió la persona. */
  incluyeLoPedido: 6,
};

/** Cuántas sugerencias de una misma receta se muestran como máximo (para que haya variedad). */
export const MAX_POR_RECETA = 2;
/** Cuánto se parecen dos sugerencias como máximo (0 a 1, por palabras en común) para mostrarlas juntas. */
export const MAX_PARECIDO_ENTRE_SUGERENCIAS = 0.7;
/** Cuántas combinaciones como máximo se evalúan por receta (si hay más, se sortean con la semilla). */
export const MAX_COMBINACIONES_POR_RECETA = 700;
