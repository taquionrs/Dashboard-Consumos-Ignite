/**
 * Equivalencias entre los nombres de evento de nuestra base (landings.events) y los de GA4 (dataLayer de las landings).
 * Es el ÚNICO lugar donde viven: la pantalla «GA4 y Clarity» compara solo los pares de esta tabla.
 * Verificado en el código de las landings (Tracker, FormBlock, PopupBlock, /go y /api/form). Spec: «Web con GTM, GA4 y Clarity» V5.
 */
export type Equivalencia = {
  propio: string;
  ga4: string;
  /** Qué aclarar en pantalla junto a la comparación (opcional). */
  nota?: string;
};

export const EQUIVALENCIAS_GA4: Equivalencia[] = [
  { propio: "pageview", ga4: "landing_view", nota: "Comparar contra landing_view, no contra el page_view automático de GA4." },
  { propio: "scroll", ga4: "scroll_depth" },
  { propio: "click", ga4: "link_click", nota: "Nuestro clic se cuenta en el servidor; el de GA4, en el navegador: GA4 muestra menos." },
  { propio: "post_click", ga4: "post_click", nota: "Nuestro clic se cuenta en el servidor; el de GA4, en el navegador: GA4 muestra menos." },
  { propio: "whatsapp_click", ga4: "whatsapp_click", nota: "Nuestro clic se cuenta en el servidor; el de GA4, en el navegador: GA4 muestra menos." },
  { propio: "form_submit", ga4: "form_submit", nota: "Incluye envíos que nuestra base descartó (parecían robots): el navegador no puede saberlo." },
  { propio: "popup_view", ga4: "popup_view", nota: "Solo existe donde la landing tiene ventana emergente." },
  { propio: "form_error", ga4: "form_error" },
  { propio: "form_descartado", ga4: "form_descartado", nota: "GA4 lo recibe desde el servidor de la landing." },
];
