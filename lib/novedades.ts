/**
 * Novedades de Pulso: lo que se muestra al tocar la campanita del encabezado.
 *
 * Es una lista escrita a mano en este archivo (sin base de datos): cada PR que
 * cambia algo que el equipo ve agrega UNA entrada arriba de todo. Ver
 * docs/how-to/agregar-una-novedad.md.
 *
 * Reglas:
 * - Más nueva primero. El `id` es único y estable (no se reutiliza ni se cambia:
 *   la campanita recuerda en el navegador cuál fue la última que se vio).
 * - Texto en lenguaje simple, para quien usa Pulso (no para quien lo programa).
 */

export type NovedadTipo = "nuevo" | "mejora" | "cambio" | "arreglo";
export type NovedadArea = "general" | "finanzas" | "medios" | "alertas";

export interface Novedad {
  id: string;
  /** YYYY-MM-DD */
  fecha: string;
  tipo: NovedadTipo;
  area: NovedadArea;
  titulo: string;
  detalle: string;
  /** Pantalla donde se ve el cambio (opcional). */
  ruta?: string;
}

export const TIPO_LABEL: Record<NovedadTipo, string> = {
  nuevo: "Nuevo",
  mejora: "Mejora",
  cambio: "Cambio",
  arreglo: "Arreglo",
};

export const AREA_LABEL: Record<NovedadArea, string> = {
  general: "Todo Pulso",
  finanzas: "Finanzas",
  medios: "Medios",
  alertas: "Alertas",
};

export const NOVEDADES: Novedad[] = [
  {
    id: "2026-12-utm-youtube-tiktok",
    fecha: "2026-12-31",
    tipo: "mejora",
    area: "general",
    titulo: "Link para anuncios de YouTube y un solo link para TikTok",
    detalle: "El generador de links suma «Anuncio de YouTube». En TikTok Ads ya no pide nombre ni anuncio: es un solo link y TikTok completa los nombres, como en Meta.",
    ruta: "/web/links",
  },
  {
    id: "2026-12-utm-perfil-redes",
    fecha: "2026-12-31",
    tipo: "nuevo",
    area: "general",
    titulo: "Links para el perfil de cada red",
    detalle: "En el generador de links hay un botón por red (Instagram, TikTok, YouTube, Facebook, LinkedIn, Spotify y WhatsApp) para armar el link fijo del perfil con sus etiquetas.",
    ruta: "/web/links",
  },
  {
    id: "2026-12-alerta-semanal-plataformas",
    fecha: "2026-12-30",
    tipo: "mejora",
    area: "alertas",
    titulo: "La alerta de los lunes detalla Google Ads y TikTok Ads",
    detalle: "Además del total, el mensaje muestra inversión, impresiones, clics y costo por clic de Google Ads y TikTok Ads, en el total y en cada cliente que haya invertido esa semana. Si es largo, llega en más de un mensaje.",
    ruta: "/proyectado",
  },
  {
    id: "2026-12-30-guia-medicion",
    fecha: "2026-12-30",
    tipo: "nuevo",
    area: "general",
    titulo: "Guía de medición de las landings",
    detalle: "En la Biblioteca: qué se mide, dónde se mira y qué hacer si algo falla.",
    ruta: "/biblioteca",
  },
  {
    id: "2026-12-30-ga4-conectado",
    fecha: "2026-12-30",
    tipo: "nuevo",
    area: "general",
    titulo: "Web: Pulso ya lee Google Analytics",
    detalle: "En «GA4 y Clarity» ves el estado de cada landing y, al elegir una, sus números contra los de Google.",
    ruta: "/web/ga4",
  },
  {
    id: "2026-12-29-dominios-landings",
    fecha: "2026-12-29",
    tipo: "cambio",
    area: "general",
    titulo: "Tres landings con dominio propio",
    detalle: "La Escapada, Cortado en Jarrito y El Enjambre ahora usan sus direcciones .com.ar. Los enlaces creados antes se siguen reconociendo.",
    ruta: "/web/links",
  },
  {
    id: "2026-12-29-alerta-semanal",
    fecha: "2026-12-29",
    tipo: "nuevo",
    area: "general",
    titulo: "Alerta semanal de pauta en Google Chat",
    detalle: "Los lunes a las 9 llega el resumen de la semana contra la anterior, con total y detalle por cliente.",
  },
  {
    id: "2026-12-29-proyectado-dia",
    fecha: "2026-12-29",
    tipo: "nuevo",
    area: "general",
    titulo: "Proyectado: comparación por día",
    detalle: "Además de la semana, ahora podés elegir un día y compararlo con el mismo día de la semana anterior.",
  },
  {
    id: "2026-12-28-proyectado-diciembre",
    fecha: "2026-12-28",
    tipo: "mejora",
    area: "general",
    titulo: "Proyectado: diciembre ya muestra el presupuesto",
    detalle: "Diciembre de 2026 toma el presupuesto de la hoja de proyectados, con LinkedIn en su propia columna.",
  },
  {
    id: "2026-12-28-proyectado-glosario",
    fecha: "2026-12-28",
    tipo: "mejora",
    area: "general",
    titulo: "Proyectado: qué significa cada dato",
    detalle: "Pasá el mouse por el nombre de una columna o tarjeta, o abrí «¿Qué significa cada dato?», para ver qué incluye.",
  },
  {
    id: "2026-12-28-proyectado-total-hoja",
    fecha: "2026-12-28",
    tipo: "mejora",
    area: "general",
    titulo: "Proyectado: el total del mes es el de la hoja",
    detalle: "En los meses de la hoja anual, proyectado y consumido suman solo a sus clientes. Los demás se ven abajo, fuera del total.",
  },
  {
    id: "2026-12-28-proyectado-consumido",
    fecha: "2026-12-28",
    tipo: "mejora",
    area: "general",
    titulo: "Proyectado: «Consumido» es la plata gastada",
    detalle: "La columna «Gastado» pasa a llamarse «Consumido», como en la hoja. El porcentaje figura como «% del proyectado» y solo aparece si el mes tiene proyectado.",
  },
  {
    id: "2026-12-28-proyectado-seguidores",
    fecha: "2026-12-28",
    tipo: "mejora",
    area: "general",
    titulo: "Proyectado: seguidores por cliente y semana a la vista",
    detalle: "La tabla suma seguidores totales y nuevos de cada cliente, y «Semana contra semana» vuelve a verse debajo con su selector.",
  },
  {
    id: "2026-12-28-proyectado-compacto",
    fecha: "2026-12-28",
    tipo: "mejora",
    area: "general",
    titulo: "Proyectado sin tanto scroll",
    detalle: "Presupuesto, Semana y Seguidores se ven de a uno, con botones. La tabla muestra una línea por cliente.",
  },
  {
    id: "2026-12-28-proyectado-hoja-2027",
    fecha: "2026-12-28",
    tipo: "mejora",
    area: "general",
    titulo: "Proyectado 2027 sale de la hoja anual",
    detalle: "Desde enero de 2027, el presupuesto por cliente y plataforma se lee de la hoja TAQUION_PROYECTADO_VS_GASTO_2027. Elegí el mes en Medios → Proyectado.",
  },
  {
    id: "2026-12-28-proyectado-en-medios",
    fecha: "2026-12-28",
    tipo: "mejora",
    area: "general",
    titulo: "Proyectado ahora está dentro de Medios",
    detalle: "Es la primera pestaña de Medios, antes de Campañas. Ya no aparece como enlace aparte en el menú de arriba.",
  },
  {
    id: "2026-12-28-tiktok-en-cuentas",
    fecha: "2026-12-28",
    tipo: "mejora",
    area: "general",
    titulo: "La pauta de TikTok ya se suma en Cuentas",
    detalle: "Al elegir una comunidad en Cuentas, el total y la tabla de campañas incluyen Meta y TikTok. En Proyectado, la columna de TikTok ahora se llama así.",
  },
  {
    id: "2026-12-28-proyectado-por-cuenta",
    fecha: "2026-12-28",
    tipo: "mejora",
    area: "general",
    titulo: "Proyectado: una pestaña por cuenta y semana contra semana",
    detalle: "Cada cuenta tiene su pestaña, con proyectado contra gastado en grande y la última semana cerrada contra la anterior: inversión, impresiones, clics y seguidores, y el total de seguidores de cada red. La pantalla dice dónde cargar el presupuesto. Las comunidades se reconocen por el nombre de la campaña.",
  },
  {
    id: "2026-12-28-proyectado-del-mes",
    fecha: "2026-12-28",
    tipo: "nuevo",
    area: "general",
    titulo: "Proyectado del mes por cliente",
    detalle: "Nueva pantalla «Proyectado»: el presupuesto de la hoja maestra por cliente, separado en Meta y Google, contra lo gastado. Se elige el mes y el cliente. La ven los perfiles Finanzas y Medios.",
  },
  {
    id: "2026-12-24-aviso-cambio-de-acceso",
    fecha: "2026-12-24",
    tipo: "nuevo",
    area: "general",
    titulo: "La campanita avisa si cambia tu acceso",
    detalle: "Cuando se te suma o se te quita una sección, la campanita lo dice. Compara con lo último que vio este navegador.",
  },
  {
    id: "2026-12-24-medios-junto",
    fecha: "2026-12-24",
    tipo: "mejora",
    area: "general",
    titulo: "Medios aparece como una sola sección",
    detalle: "En la Vista general y en «Tu acceso», Campañas, Anuncios, Comparación de plataformas y Alertas van juntos en «Medios». Cada sección (Finanzas, Cuentas, Medios y Web) detalla lo que incluye.",
    ruta: "/crm",
  },
  {
    id: "2026-12-24-tu-acceso",
    fecha: "2026-12-24",
    tipo: "nuevo",
    area: "general",
    titulo: "Nueva tarjeta «Tu acceso»",
    detalle: "En la Vista general, una tarjeta muestra tu nivel de acceso y qué podés ver, y arma el mensaje para pedir más. El perfil Finanzas la tiene como botón en el encabezado. Si intentás abrir algo que no tenés, ahora Pulso te lo dice.",
    ruta: "/crm",
  },
  {
    id: "2026-12-21-menu-perfiles-no-se-corta",
    fecha: "2026-12-21",
    tipo: "mejora",
    area: "general",
    titulo: "El desplegable «Perfiles» ya no se corta",
    detalle: "Cuando el encabezado se acomoda en dos filas, la lista de Perfiles se abría hacia afuera de la pantalla y tapaba el aviso y las tarjetas. Ahora se abre siempre hacia donde hay lugar.",
    ruta: "/crm",
  },
  {
    id: "2026-12-21-web-ga4-clarity",
    fecha: "2026-12-21",
    tipo: "nuevo",
    area: "general",
    titulo: "Web: nueva pestaña «GA4 y Clarity»",
    detalle: "En Web hay una pestaña nueva que muestra el estado de la conexión con GA4 de cada página y, al elegir una, compara nuestros números con los de GA4 (visitas, scroll, clics, formularios) y explica por qué difieren. También tiene el botón «Ver grabaciones» de Clarity. Mientras no estén cargadas las credenciales de GA4 dice «sin conexión» y no cambia nada más.",
    ruta: "/web/ga4",
  },
  {
    id: "2026-12-21-eventos-con-nombres-legibles",
    fecha: "2026-12-21",
    tipo: "mejora",
    area: "general",
    titulo: "Eventos de landings con nombres que se entienden",
    detalle: "En la Vista general, la tabla «Eventos de landings» ahora dice «Bajó por la página · Hasta el 100 % de la página» en lugar de «scroll · 100», y lo mismo con formularios, errores, clics a WhatsApp y redes. Al pasar el mouse se ve el nombre interno. La sección Web usa ahora los mismos nombres (por ejemplo «Clic en red» pasa a «Clic en una red social»). Arriba de la tabla hay una nota: incluye visitas que parecen robots; la sección Web las saca.",
    ruta: "/crm",
  },
  {
    id: "2026-12-19-segmentacion-proyectado",
    fecha: "2026-12-19",
    tipo: "mejora",
    area: "general",
    titulo: "Segmentación: Meta ahora muestra el proyectado contra lo ejecutado",
    detalle: "En Cuentas, la tabla «Segmentación: Meta» suma, por conjunto de anuncios, el presupuesto proyectado (el que está configurado en Meta), cuánto se consumió, el ritmo (en ritmo, sobre-ritmo o bajo-ritmo, igual que en Finanzas) y el remanente. Si el presupuesto es de la campaña, aparece una vez por campaña con sus conjuntos debajo; si es de cada conjunto, en cada uno. Vale para todas las cuentas y todos los clientes. Es información interna: no va en el link que se comparte con clientes.",
    ruta: "/cuentas",
  },
  {
    id: "2026-12-18-vista-general",
    fecha: "2026-12-18",
    tipo: "nuevo",
    area: "general",
    titulo: "Vista general: el resumen del CRM, en Pulso",
    detalle: "Nueva pantalla de inicio «Vista general» (primera del menú): el resumen por cliente que arma el CRM de Comunidades — semáforo de alertas, video por anuncio con Hook y Hold, embudo y eventos de las landings — con una guía corta para recorrer Pulso. Es una copia de lectura: para corregir o ver el detalle se entra al CRM. El perfil Finanzas sigue entrando directo a su panel.",
    ruta: "/crm",
  },
  {
    id: "2026-12-17-biblioteca",
    fecha: "2026-12-17",
    tipo: "nuevo",
    area: "general",
    titulo: "Biblioteca de documentos",
    detalle: "Nueva sección «Biblioteca» en el menú (📚): las guías, definiciones de métricas y eventos, plan de UTMs y reportes de referencia de Pulso, por categoría y en PDF. La ve cualquier persona con acceso a Pulso.",
  },
  {
    id: "2026-12-17-docs-al-dia",
    fecha: "2026-12-17",
    tipo: "mejora",
    area: "general",
    titulo: "Documentación al día",
    detalle: "La documentación de Pulso (carpeta docs) ahora incluye los links para clientes, creatividades con Hook y Hold, segmentación de Meta, el filtro de robots de Web, el permiso propio de Cuentas y el menú «Perfiles».",
  },
  {
    id: "2026-12-17-menu-perfiles",
    fecha: "2026-12-17",
    tipo: "mejora",
    area: "general",
    titulo: "Menú: nuevo desplegable «Perfiles»",
    detalle: "En el encabezado hay un desplegable «Perfiles» con Medios/Ignite, Cuentas, Web y Finanzas (los que tengas habilitados). El resto de los enlaces (Cortes, Equivalencias, Usuarios, Configuración) quedan sueltos y el menú ocupa menos lugar.",
  },
  {
    id: "2026-12-16-creatividades-hook-hold",
    fecha: "2026-12-16",
    tipo: "nuevo",
    area: "medios",
    titulo: "Creatividades: Hook rate, Hold rate y qué hacer con cada video",
    detalle: "La tabla de creatividades (Cuentas y Medios → Anuncios) suma, para los videos, el Hook rate (cuántos frenan el scroll y miran 3 segundos) y el Hold rate (cuántos de esos llegan a los 15 segundos), con la recomendación del reporte de pauta: escalar, reeditar el desarrollo, cambiar la apertura o pausar. Es solo interno: no aparece en el link del cliente.",
    ruta: "/cuentas",
  },
  {
    id: "2026-12-16-web-sin-robots",
    fecha: "2026-12-16",
    tipo: "mejora",
    area: "general",
    titulo: "Web: las visitas de robots quedan afuera de Resumen, Origen y Embudo",
    detalle: "Había visitantes de EE. UU. que entraban a todas las landings juntas, todos los días a la misma hora y sin origen: un monitor automático, no público. Ahora se dejan afuera (con un aviso arriba y un botón para incluirlos) y las conversiones reflejan a las personas. En «Qué tocan», los clics sin identificar se marcan como tales.",
    ruta: "/web/resumen",
  },
  {
    id: "2026-12-14-cuentas-segmentacion-meta",
    fecha: "2026-12-14",
    tipo: "nuevo",
    area: "finanzas",
    titulo: "Cuentas: segmentación de Meta por conjunto de anuncios",
    detalle: "Debajo del análisis de creatividades hay una sección nueva con lo que está configurado en Meta para cada conjunto: edad, género, ubicaciones, intereses, audiencias y dónde se muestra. Es solo interna: no aparece en el link que se comparte con clientes.",
    ruta: "/cuentas",
  },
  {
    id: "2026-12-11-cuentas-registro-de-links",
    fecha: "2026-12-11",
    tipo: "nuevo",
    area: "finanzas",
    titulo: "Cuentas: registro de todos los links para clientes",
    detalle: "Debajo de «Compartir con el cliente» hay un desplegable (cerrado de entrada) con todos los links activos, agrupados por cliente, para copiarlos o abrirlos desde un solo lugar.",
    ruta: "/cuentas",
  },
  {
    id: "2026-12-11-cuentas-selector-unico-este-mes",
    fecha: "2026-12-11",
    tipo: "mejora",
    area: "finanzas",
    titulo: "Cuentas: un solo selector y «Este mes» por defecto",
    detalle:
      "En Cuentas se sacaron las pestañas de abajo: ahora el desplegable «Cuenta» incluye las cuentas publicitarias y también las comunidades (La Comunidad Podcast, El Enjambre, La Escapada, Cortado en Jarrito). Además la pantalla abre en «Este mes» en vez de «Todo el plan», que tardaba más y hacía fallar TikTok.",
    ruta: "/cuentas",
  },
  {
    id: "2026-12-11-cuentas-ocultar-planillas-froneri",
    fecha: "2026-12-11",
    tipo: "cambio",
    area: "finanzas",
    titulo: "Cuentas: se ocultan las tablas de Froneri que se cargan a mano",
    detalle:
      "En Cuentas ya no se ven el presupuesto del año, las metas del plan, los gastos fuera de las plataformas, el gasto por marca / ocasión / objetivo ni «Marca por ocasión»: como piden cargas manuales, se llevan mejor en una planilla común. No se borró nada: lo cargado sigue guardado y las tablas se pueden volver a mostrar. Siguen en Cuentas las creatividades, el link para clientes y el orgánico.",
    ruta: "/cuentas",
  },
  {
    id: "2026-12-11-usuarios-perfiles-cuentas-web",
    fecha: "2026-12-11",
    tipo: "nuevo",
    area: "general",
    titulo: "Usuarios: permiso propio para Cuentas y perfiles Cuentas y Web",
    detalle:
      "En /usuarios, al dar de alta hay dos perfiles nuevos: «Cuentas» y «Web». Cuentas ahora tiene su propia casilla, separada de Finanzas, así se puede dar acceso solo a Cuentas sin mostrar Finanzas, Cortes ni Equivalencias. Quienes ya tenían Finanzas siguen viendo Cuentas: no pierden nada.",
    ruta: "/usuarios",
  },
  {
    id: "2026-12-11-creatividades-solo-activas",
    fecha: "2026-12-11",
    tipo: "mejora",
    area: "finanzas",
    titulo: "Creatividades: «Solo con actividad» y orden por fecha",
    detalle:
      "La tabla de creatividades (Cuentas, Medios → Anuncios y el link del cliente) tiene un interruptor «Solo con actividad», siempre encendido al abrir, que muestra únicamente los anuncios activos que están entregando ahora. Si lo apagás ves también los que ya no entregan. Además los anuncios aparecen ordenados por fecha de creación, los más nuevos primero, y cada uno muestra cuándo se creó. Tocando «Anuncio» invertís ese orden y tocando Gasto, CTR, etc. ordenás por esa columna.",
    ruta: "/cuentas",
  },
  {
    id: "2026-12-11-cuentas-creatividades-siempre",
    fecha: "2026-12-11",
    tipo: "mejora",
    area: "finanzas",
    titulo: "Cuentas: las creatividades se cargan solas, también con períodos largos",
    detalle:
      "Antes, con períodos largos (por ejemplo Todo el plan) había que tocar «Cargar». Ahora la tabla de creatividades se carga siempre al abrir Cuentas o al cambiar de período. Con períodos largos la primera vez puede tardar un poco más.",
    ruta: "/cuentas",
  },
  {
    id: "2026-12-11-cuentas-tiktok-60-dias",
    fecha: "2026-12-11",
    tipo: "arreglo",
    area: "finanzas",
    titulo: "Cuentas: el orgánico de TikTok ya no falla con períodos largos",
    detalle:
      "Con un período largo (por ejemplo Todo el plan) TikTok rechazaba la consulta porque solo informa los últimos 60 días. Ahora Pulso pide esos 60 días y la pantalla avisa qué tramo se está viendo, igual que con los seguidores nuevos de Instagram.",
    ruta: "/cuentas",
  },
  {
    id: "2026-12-11-cuentas-link-para-clientes",
    fecha: "2026-12-11",
    tipo: "nuevo",
    area: "finanzas",
    titulo: "Cuentas: link para que el cliente vea sus creatividades",
    detalle:
      "Al final de Cuentas hay un bloque «Compartir con el cliente»: con «Crear link» se genera una dirección que el cliente abre sin usuario ni contraseña y donde ve solo la tabla de creatividades de lo suyo, con tres períodos (este mes, mes pasado, últimos 28 días). No ve otras pantallas ni otros clientes. El link no vence y no se rompe: si querés cortarlo, lo desactivás desde el mismo bloque. Los clientes de comunidades se comparten por cliente; una cuenta con campañas de varios clientes no se puede compartir entera.",
    ruta: "/cuentas",
  },
  {
    id: "2026-12-10-menu-configurable",
    fecha: "2026-12-10",
    tipo: "nuevo",
    area: "general",
    titulo: "Configuración del menú",
    detalle:
      "Ahora podés elegir qué enlaces ver arriba (Finanzas, Medios, Cuentas, Web…) con un interruptor, cambiarles el orden con ↑ ↓ y confirmar con Guardar o deshacer con Descartar. Lo que apagues no se borra ni cambia tus permisos. Con muchos enlaces, el menú se desplaza hacia el costado. Es una preferencia de tu navegador: no cambia el menú de tus compañeros.",
    ruta: "/configuracion",
  },
  {
    id: "2026-12-04-instagram-seguidores-nuevos",
    fecha: "2026-12-04",
    tipo: "arreglo",
    area: "finanzas",
    titulo: "Cuentas: seguidores nuevos de Instagram con períodos largos",
    detalle:
      "Con un período largo (por ejemplo Todo el plan) los seguidores nuevos de Instagram no aparecían y salía un aviso de campo discontinuado. Windsor solo informa los últimos 30 días: ahora se muestran esos días y la pantalla avisa qué tramo se está viendo.",
    ruta: "/cuentas",
  },
  {
    id: "2026-12-04-cuentas-pestanas-anuncios",
    fecha: "2026-12-04",
    tipo: "mejora",
    area: "finanzas",
    titulo: "Cuentas: una pestaña por comunidad, con el resumen por anuncio",
    detalle:
      "En Cuentas, cada cuenta o comunidad (La Comunidad Podcast, El Enjambre, La Escapada, Cortado en Jarrito) tiene ahora su pestaña. Muestra el resumen de las métricas que vemos por anuncio (gasto, CTR, CPC, seguidores, costo por seguidor y más) y cuáles son sus mejores y peores anuncios.",
    ruta: "/cuentas",
  },
  {
    id: "2026-12-03-cuentas-clientes-comunidades",
    fecha: "2026-12-03",
    tipo: "mejora",
    area: "finanzas",
    titulo: "Cuentas: vista por cliente para La Comunidad Podcast, El Enjambre, La Escapada y Cortado en Jarrito",
    detalle:
      "En Cuentas hay botones para ver cada uno de estos cuatro clientes. Muestran su pauta (solo las campañas de ese cliente: tres comparten la cuenta «TQN - Growing 2 - LC» y La Escapada tiene la suya) y su orgánico (solo las cuentas de Instagram, Facebook, TikTok y YouTube que se llamen como él). Si todavía no están conectadas en Windsor, la pantalla lo avisa y muestra la pauta igual.",
    ruta: "/cuentas",
  },
  {
    id: "2026-12-02-cuentas-metricas-organico",
    fecha: "2026-12-02",
    tipo: "mejora",
    area: "finanzas",
    titulo: "Cuentas: las métricas de orgánico que pidió el equipo, por red, y YouTube",
    detalle:
      "En el orgánico de Cuentas, cada red muestra sus métricas principales. Instagram y Facebook: gasto en pauta, seguidores, impresiones, alcance y clics en el enlace. TikTok: likes, guardados, compartidos, seguidores y el gasto si la cuenta tiene pauta en TikTok Ads. YouTube (nuevo): suscriptores, likes, compartidos y guardados. Debajo quedan las demás métricas. YouTube también tiene que estar conectado en Windsor; si no lo está, Pulso lo avisa con el link.",
    ruta: "/cuentas",
  },
  {
    id: "2026-11-30-cuentas-organico-tiktok",
    fecha: "2026-11-30",
    tipo: "mejora",
    area: "finanzas",
    titulo: "Cuentas: orgánico de TikTok y aviso claro cuando falta conectar una red",
    detalle:
      "La sección de orgánico de Cuentas suma TikTok: seguidores, seguidores nuevos, alcance, vistas, interacciones y los 10 videos con más interacciones de cada cuenta. Además, cuando Instagram, Facebook o TikTok todavía no están conectados en Windsor, Pulso lo dice con un aviso y el link para conectarlos, en vez de mostrar un cartel de falla. Las redes que sí están conectadas se ven normal.",
    ruta: "/cuentas",
  },
  {
    id: "2026-11-30-cuentas-organico",
    fecha: "2026-11-30",
    tipo: "nuevo",
    area: "finanzas",
    titulo: "Cuentas: orgánico de Instagram y Facebook junto a la pauta",
    detalle:
      "En Cuentas hay una sección nueva con el orgánico del mismo período: seguidores, seguidores nuevos, alcance, vistas, interacciones y las 10 publicaciones con más interacciones de cada cuenta de Instagram y página de Facebook. Se compara con el alcance y las impresiones de la pauta. Se actualiza cada 5 minutos (Meta consolida el alcance y las vistas con hasta un día de demora). Necesita que Instagram y Facebook estén conectados en Windsor.ai.",
    ruta: "/cuentas",
  },
  {
    id: "2026-11-25-cuentas-metas",
    fecha: "2026-11-25",
    tipo: "mejora",
    area: "finanzas",
    titulo: "Cuentas: metas del plan de medios contra lo real",
    detalle:
      "En Cuentas, cada línea del presupuesto puede tener metas del plan de medios: impresiones, alcance y CPM de referencia. Pulso las compara con lo que midió Meta para las marcas de esa línea y muestra el cumplimiento. El alcance es aproximado (suma el de cada campaña) y el CPM se lee al revés: menos es mejor.",
    ruta: "/cuentas",
  },
  {
    id: "2026-11-25-cuentas-gastos-a-mano",
    fecha: "2026-11-25",
    tipo: "mejora",
    area: "finanzas",
    titulo: "Cuentas: gastos fuera de las plataformas",
    detalle:
      "En Cuentas ahora se cargan a mano los gastos que no salen de Meta (pagos a creadores de contenido, envíos, shooting). Cada uno cuenta contra una línea del presupuesto, así Activaciones y Shooting dejan de aparecer vacíos y el ejecutado y el saldo suman todo. Se pueden editar y borrar, y queda registrado quién lo hizo. También se ve el total por campaña (por ejemplo, cuánto se gastó en creadores en Primavera).",
    ruta: "/cuentas",
  },
  {
    id: "2026-11-25-cuentas",
    fecha: "2026-11-25",
    tipo: "nuevo",
    area: "finanzas",
    titulo: "Cuentas: el gasto por marca, ocasión y objetivo",
    detalle:
      "Pantalla nueva, Cuentas, para quien tiene Finanzas. Ordena el gasto real de Meta por marca, por ocasión (Asado del Domingo, Halloween, Cyber Monday...) y por objetivo (awareness, consideración, conversión), leyendo el nombre de cada campaña. Además se carga el presupuesto del año por línea (EPA!, Torpedo, Conversión...) y Pulso muestra cuánto se ejecutó, el porcentaje y el saldo. Por ahora es solo Meta. Las campañas con más de una marca van aparte como Multimarca, y las que no siguen la convención de nombre se listan para revisarlas.",
    ruta: "/cuentas",
  },
  {
    id: "2026-11-03-historial-proyectado",
    fecha: "2026-11-03",
    tipo: "mejora",
    area: "finanzas",
    titulo: "Pulso guarda el proyectado de cada mes",
    detalle:
      "Todos los días Pulso guarda una foto del presupuesto proyectado de la hoja. Cuando el mes termina queda congelada: aunque después se edite o se borre la hoja, al mirar un mes anterior se ve lo que se proyectó en ese momento. El historial empieza desde hoy.",
    ruta: "/",
  },
  {
    id: "2026-11-03-proyectado-por-mes",
    fecha: "2026-11-03",
    tipo: "arreglo",
    area: "finanzas",
    titulo: "El proyectado ahora sigue al período elegido",
    detalle:
      "Al mirar el mes anterior, el presupuesto proyectado (general y por campaña) mostraba el del mes en curso. Ahora se toma el del mes que estás viendo. Si el período abarca dos meses (por ejemplo del 15/10 al 15/11) se suman los dos presupuestos mensuales completos y se avisa en pantalla.",
    ruta: "/",
  },
  {
    id: "2026-10-22-costo-por-seguidor",
    fecha: "2026-10-22",
    tipo: "nuevo",
    area: "medios",
    titulo: "Anuncios: costo por seguidor",
    detalle:
      "Cada anuncio de Meta y TikTok muestra ahora el costo por seguidor: lo gastado dividido por los seguidores ganados. Si el anuncio no ganó seguidores, se ve un guion. Tocá el ? al lado del nombre para ver cómo se calcula, con la cuenta de ese anuncio.",
    ruta: "/medios/anuncios",
  },
  {
    id: "2026-10-15-fechas-personalizadas",
    fecha: "2026-10-15",
    tipo: "arreglo",
    area: "general",
    titulo: "Fechas personalizadas: ahora sí cambian los datos",
    detalle:
      "En el selector de fecha, Personalizado guardaba las fechas pero la pantalla seguía mostrando Este mes. Ahora elegís desde y hasta, tocás Aplicar y Finanzas, Campañas, Anuncios y Comparación muestran ese período (hasta 366 días; la fecha hasta no puede ser futura). El presupuesto proyectado sigue siendo el del mes en curso.",
  },
  {
    id: "2026-10-15-cpc",
    fecha: "2026-10-15",
    tipo: "nuevo",
    area: "medios",
    titulo: "CPC (costo por click) en Campañas y Anuncios",
    detalle:
      "Campañas tiene una columna nueva, CPC, y cada tarjeta de Anuncios muestra su costo por click. En Anuncios, el orden Menor CPC pone arriba a los anuncios que más barato consiguen cada click, con una insignia en el mejor de cada campaña. Es gasto dividido clicks; sin clicks se ve un guion.",
    ruta: "/medios",
  },
  {
    id: "2026-10-15-primera-carga",
    fecha: "2026-10-15",
    tipo: "arreglo",
    area: "general",
    titulo: "La primera carga del día ya no se corta con error",
    detalle:
      "A veces la primera consulta de un período nuevo tarda más de 20 segundos y Pulso mostraba error o una plataforma en $0. Ahora espera hasta 50 segundos y trae los datos. Además, cada mañana (alrededor de las 7:30) Pulso hace esa primera consulta por su cuenta, así que cuando entrás ya está lista.",
  },
  {
    id: "2026-10-14-cruce-hoja",
    fecha: "2026-10-14",
    tipo: "arreglo",
    area: "medios",
    titulo: "Presupuesto proyectado: el cruce con la hoja ya no se rompe por detalles que no se ven",
    detalle:
      "Antes, un número de cuenta de Google con guiones, un espacio doble o una mayúscula distinta dejaban la campaña en Sin objetivo cargado sin avisar. Ahora esos detalles no importan, y si una fila de la hoja no encuentra su campaña, Campañas lo avisa arriba con el motivo (cuenta que no existe o nombres que sí existen en esa cuenta).",
    ruta: "/medios",
  },
  {
    id: "2026-10-14-plataformas-conectadas",
    fecha: "2026-10-14",
    tipo: "mejora",
    area: "general",
    titulo: "Solo se prenden las plataformas conectadas, y las pantallas cargan por partes",
    detalle:
      "LinkedIn Ads todavía no tiene datos reales, así que aparece apagada y como sin conectar. Además, en Campañas y Anuncios se ve enseguida lo que ya llegó (Google, Meta) sin esperar a la plataforma más lenta; un aviso dice cuál falta.",
  },
  {
    id: "2026-10-09-plataformas-y-estados",
    fecha: "2026-10-09",
    tipo: "mejora",
    area: "general",
    titulo: "Todas las plataformas prendidas y avisos de carga más claros",
    detalle:
      "Al entrar, todas las plataformas vienen seleccionadas y tu elección te acompaña al cambiar de pantalla. Mientras algo carga ves en qué etapa va (cargando, en proceso, ya casi) y un Listo al terminar. Si una pantalla falla, ahora dice a quién avisar y cuánto se estima que tarda el arreglo. La campanita y el menú ya no desaparecen cuando algo falla.",
  },
  {
    id: "2026-10-09-seguidores-siempre",
    fecha: "2026-10-09",
    tipo: "arreglo",
    area: "medios",
    titulo: "Anuncios: los seguidores ganados ya no desaparecen",
    detalle:
      "En Meta y TikTok cada anuncio muestra siempre la fila de seguidores ganados: el número real (0 si no ganó ninguno) o un guion si en ese momento no se pudo cargar. Antes, si esa consulta fallaba, la métrica desaparecía en silencio varios minutos.",
    ruta: "/medios/anuncios",
  },
  {
    id: "2026-10-07-novedades",
    fecha: "2026-10-07",
    tipo: "nuevo",
    area: "general",
    titulo: "Esta campanita: novedades de Pulso",
    detalle: "Acá vas a ver las funciones nuevas y los cambios. El puntito rosa te avisa cuando hay algo que todavía no viste.",
  },
  {
    id: "2026-10-02-alertas-pantalla",
    fecha: "2026-10-02",
    tipo: "nuevo",
    area: "alertas",
    titulo: "Medios → Alertas: el registro de cada alerta enviada",
    detalle:
      "Cada alerta que llega al espacio IGNITE queda guardada. Podés marcarla como revisada o descartarla con un motivo, ver cuántas veces se repite y leer el mensaje exacto que se envió. Nada se borra: queda el historial.",
    ruta: "/medios/alertas",
  },
  {
    id: "2026-10-02-resumen-completo",
    fecha: "2026-10-02",
    tipo: "arreglo",
    area: "alertas",
    titulo: "El resumen sale completo aunque Windsor tarde",
    detalle: "Antes, si Windsor tardaba en responder, el resumen de los martes y jueves podía salir sin los anuncios de Meta. Ahora espera lo necesario.",
  },
  {
    id: "2026-10-01-resumen-alertas",
    fecha: "2026-10-01",
    tipo: "nuevo",
    area: "alertas",
    titulo: "Resumen de alertas al espacio IGNITE (martes y jueves, 8:00)",
    detalle:
      "Gasto contra lo proyectado (proyección a fin de mes, presupuesto del mes próximo, hoja de proyectados) y performance de anuncios (costo por seguidor, variación contra la semana anterior, frecuencia y CTR bajo el de su campaña).",
    ruta: "/medios/alertas",
  },
  {
    id: "2026-10-01-presupuesto-diario",
    fecha: "2026-10-01",
    tipo: "mejora",
    area: "medios",
    titulo: "Presupuesto diario recomendado: el monto exacto por día",
    detalle:
      "Ahora se ve como “$164.747 x día”, con el cambio respecto de tu ritmo actual entre paréntesis (desde el día 3 del mes). Va en verde cuando hay que subir el gasto diario.",
    ruta: "/medios",
  },
  {
    id: "2026-10-01-montos-completos",
    fecha: "2026-10-01",
    tipo: "mejora",
    area: "general",
    titulo: "Montos completos y “Total proyectado”",
    detalle: "El total proyectado y el total gastado se muestran completos, sin abreviar ($5.000.000, no $5M). Además, “Total presupuesto” pasó a llamarse “Total proyectado”.",
  },
  {
    id: "2026-10-01-seguidores",
    fecha: "2026-10-01",
    tipo: "nuevo",
    area: "medios",
    titulo: "Anuncios: seguidores ganados por anuncio",
    detalle: "En Meta y TikTok, cada anuncio muestra cuántos seguidores ganó en el período.",
    ruta: "/medios/anuncios",
  },
  {
    id: "2026-10-01-sin-conversiones",
    fecha: "2026-10-01",
    tipo: "cambio",
    area: "medios",
    titulo: "Anuncios: se quitaron Conversiones y CPL",
    detalle: "Por ahora no hacían falta. Los datos siguen disponibles si más adelante se necesitan de nuevo.",
    ruta: "/medios/anuncios",
  },
  {
    id: "2026-09-30-datos-estables",
    fecha: "2026-09-30",
    tipo: "arreglo",
    area: "general",
    titulo: "Datos más estables y rápidos",
    detalle:
      "Si Windsor falla o tarda, Pulso ya no muestra datos de ejemplo como si fueran reales: avisa con el motivo y un botón “Reintentar”, o muestra los últimos datos con la hora de la actualización. Las pantallas también cargan más rápido.",
  },
];

/** Cuántas novedades hay más nuevas que la última que vio esta persona (en este navegador). */
export function countUnseen(seenId: string | null, list: Novedad[] = NOVEDADES): number {
  if (!seenId) return list.length;
  const idx = list.findIndex((n) => n.id === seenId);
  return idx === -1 ? list.length : idx;
}

/** ¿Esta novedad es nueva respecto de la última que se había visto? */
export function isUnseen(id: string, seenId: string | null, list: Novedad[] = NOVEDADES): boolean {
  const idx = list.findIndex((n) => n.id === id);
  if (idx === -1) return false;
  return idx < countUnseen(seenId, list);
}
