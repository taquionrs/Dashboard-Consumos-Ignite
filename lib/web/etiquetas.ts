/**
 * Nombres legibles de los eventos de las landings y de sus destinos.
 *
 * Es el ÚNICO diccionario de Pulso: lo usan la sección Web (Resumen) y la Vista
 * general (tabla «Eventos de landings»). Un evento o destino que no está acá NO se
 * oculta: se muestra tal cual, para que se note que falta traducirlo.
 * Spec: «Web con GTM, GA4 y Clarity, y nombres de eventos» (Parte 1).
 */

const EVENTO: Record<string, string> = {
  pageview: "Visita a la página",
  scroll: "Bajó por la página",
  form_submit: "Formulario enviado",
  form_error: "Error al enviar el formulario",
  form_descartado: "Envío descartado (anti-robot)",
  whatsapp_click: "Clic para unirse por WhatsApp",
  click: "Clic en una red social",
  post_click: "Clic en un video o publicación",
  popup_view: "Ventana emergente mostrada",
};

const FORMULARIO: Record<string, string> = {
  f_alta: "Alta a la comunidad",
  f_encuesta: "Encuesta «¿De qué te escapás?»",
  f_nominar: "Nominación",
  fhnhp9j: "Formulario de El Enjambre (nombre por confirmar)",
};

const RED: Record<string, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  spotify: "Spotify",
};

const ERROR_HTTP: Record<string, string> = {
  "403": "No pasó la verificación de persona (CAPTCHA)",
  "400": "Faltó completar un campo",
  "404": "El formulario ya no estaba disponible",
  "413": "El envío era demasiado grande",
  "429": "Demasiados envíos seguidos",
};

export function etiquetaEvento(evento: string): string {
  return EVENTO[evento] ?? evento;
}

const conMayuscula = (s: string) => s.split("-").filter(Boolean).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ");

function dominio(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** Texto legible del destino de un evento. Vacío si no hay destino. */
export function etiquetaDestino(evento: string, destino: string | null | undefined): string {
  const d = (destino ?? "").trim();
  if (!d) return "";
  switch (evento) {
    case "scroll":
      return /^\d+$/.test(d) ? `Hasta el ${d} % de la página` : d;
    case "form_submit":
      return FORMULARIO[d] ?? `Formulario (código ${d})`;
    case "popup_view":
      return `Ventana (código ${d})`;
    case "form_error": {
      const codigo = d.match(/^(\d{3})/)?.[1];
      return codigo ? (ERROR_HTTP[codigo] ?? "Otro error") : "Otro error";
    }
    case "form_descartado":
      if (d === "sin_interaccion") return "No hubo interacción con el formulario";
      if (/^demasiado_rapido/.test(d)) return "Envío casi instantáneo (menos de 0,8 segundos)";
      if (d === "campo_trampa_completo") return "Completó un campo oculto (robot)";
      return d;
    case "whatsapp_click":
      return conMayuscula(d);
    case "click":
      return RED[d.toLowerCase()] ?? d;
    case "post_click":
      return dominio(d) ?? d;
    default:
      return d;
  }
}
