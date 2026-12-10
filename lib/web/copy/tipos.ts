// Tipos del recomendador de copys de Taquion. Sin dependencias: este módulo se puede copiar tal cual a otro proyecto.

/** Qué clase de texto es el lugar que se quiere mejorar (cada clase tiene sus propias reglas de largo y de estilo). */
export type Tipo = "titulo" | "bajada" | "cta" | "boton_hint" | "rotulo" | "kicker" | "sello" | "frase";

/** Qué función cumple un fragmento dentro de una mezcla. */
export type Rol = "apertura" | "pregunta" | "promesa" | "nucleo" | "cola" | "cierre";

/** Qué aporta un fragmento al mensaje (sirve para puntuar contra la meta del test). */
export type Etiqueta = "accion" | "beneficio" | "identidad" | "curiosidad" | "friccion" | "emocion" | "concreto";

export type Fragmento = {
  /** El texto, en el formato de una oración: empieza con mayúscula; las colas empiezan en minúscula. */
  t: string;
  rol: Rol;
  /** Para qué tipos de lugar sirve. */
  tipos: Tipo[];
  tags: Etiqueta[];
  /** Si dice algo que hay que comprobar antes de publicar, qué comprobar. Se muestra como alerta. */
  verificar?: string;
};

export type Marca = {
  slug: string;
  nombre: string;
  /** Cómo habla la marca, en una frase. */
  voz: string;
  /** A quién le habla. */
  publico: string;
  /** Palabras propias de la marca (suman puntos si aparecen). */
  palabras: string[];
  /** Palabras que la marca no usa (descartan la mezcla si aparecen). */
  evitar: string[];
  fragmentos: Fragmento[];
};

/** Meta de un test, tal como la guarda Brújula (evento de la landing). */
export type Meta = "whatsapp_click" | "form_submit" | "post_click" | "click" | "any_click" | "scroll";

export type Sugerencia = {
  texto: string;
  /** 0 a 100. */
  puntaje: number;
  /** Nombre de la receta con la que se armó. */
  receta: string;
  /** Por qué puntúa bien, en lenguaje simple. */
  razones: string[];
  /** Cosas a revisar antes de usarla. */
  alertas: string[];
};

export type Pedido = {
  marca: string;
  tipo: Tipo;
  /** El texto de la versión A (el actual). */
  original: string;
  meta?: Meta | string;
  /** Cambia el sorteo: con otra semilla salen otras mezclas. */
  semilla?: number;
  cantidad?: number;
  /** Una palabra o idea que se quiere que aparezca (opcional). */
  incluir?: string;
};
