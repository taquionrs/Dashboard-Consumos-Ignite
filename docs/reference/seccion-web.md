# Sección Web (tráfico de las páginas)

Desde diciembre de 2026 Pulso también mide el tráfico de las landings y homes (migración desde Norte-KPI). Entrada: `/web`, que abre en Resumen.

| Pantalla | Ruta | Qué muestra | Escribe en la base |
|---|---|---|---|
| Resumen | `/web/resumen` | Visitantes, conversión, scroll, celular, gráfico por día, comparación entre páginas y qué tocan | No |
| Origen del tráfico | `/web/origen` | Fuente, medio y campaña con visitantes y conversión; países | No |
| Embudo | `/web/embudo` | Por página: entran, llegan a la mitad, tocan un botón | No |
| Eventos en vivo | `/web/eventos` | Últimos 100 eventos de 2 días, se actualiza cada 4 s | No |
| GA4 y Clarity | `/web/ga4` | Estado de la conexión con GA4; por página, nuestros números contra los de GA4 (solo eventos equivalentes, con el porqué de la diferencia), canales de GA4 y botón «Ver grabaciones» de Clarity | No |
| Generador de links | `/web/links` | Arma links con UTMs y los guarda en el registro | **Sí**: `utm_create`, `utm_create_many`, `utm_update`, `utm_delete` |
| Tests A/B | `/web/tests` | Crear, iniciar, pausar y terminar tests; resultado e historial; CSV | **Sí**: `experiment_create`, `experiment_update`, `experiment_delete_draft` |

## Cómo se cuenta (y qué se deja afuera)
- **Visitante** = una persona distinta (cookie `visitor_id` propia de cada landing; si el navegador la bloquea, la sesión). **Visita** = cada vez que se abre la página.
- **Robots:** Resumen, Origen y Embudo **dejan afuera** a los visitantes que parecen robots (`lib/web/robots.ts`): país EE. UU. + computadora + sin `utm_` + sin página de origen, en todos sus eventos. Se detectó el 16/12/2026 un monitor automático que entraba a las 5 landings juntas todos los días a la misma hora (~12:50 de Argentina) y era el 37 % de los visitantes. Arriba de cada pantalla un aviso dice cuántos quedaron afuera, con el link **Incluirlos** (parámetro `?robots=1`, que se conserva al cambiar los filtros). **Eventos en vivo** y los resultados de **Tests A/B** no se filtran.
- **Conversión** (hoy): visitantes que tocaron algún botón ÷ visitantes. Es una medida de *interés*; el objetivo real de las 5 landings es el formulario registrado para entrar a las comunidades de WhatsApp. Hay una propuesta de tres niveles (atención, interés, conversión) pendiente de aprobar. «Formularios enviados» cuenta **envíos**, no personas, y puede ser mayor que las altas del CRM.
- **Clics sin identificar:** los clics a redes y barrios pasan por `/go/<destino>` en el servidor de cada landing. Desde la PR #65 de Landing-taquion el link lleva `vid` y `sid` (cookie y sesión) y el clic queda asociado a la persona aunque el navegador bloquee cookies. Los clics anteriores, o los que entran directo a `/go`, se muestran como «sin identificar» en «Qué tocan».

## GA4 y Clarity
- **GA4** se lee con la API de datos (solo lectura, cuenta de servicio «Lector»). Una propiedad, un flujo por landing; se filtra por dominio. Con el mismo criterio de robots que el resto de Web (sin EE. UU., salvo «Incluirlos»). Caché de 10 minutos. Sin credenciales: «sin conexión».
- **Equivalencias** entre nuestros nombres y los de GA4 en `lib/web/equivalenciasGa4.ts` (único lugar; una prueba falla si falta la etiqueta de un par). `pageview`↔`landing_view`, `scroll`↔`scroll_depth`, `click`↔`link_click`; el resto igual.
- **Por qué no coinciden:** GA4 depende del consentimiento y de los bloqueadores; nuestros clics se cuentan en el servidor y los de GA4 en el navegador; `form_submit` de GA4 incluye envíos que nuestra base descartó.
- **Clarity:** solo enlace al panel (variable `CLARITY_PROYECTOS`); no se traen métricas.

## Permiso
Una sola página nueva en `lib/access.ts`: **`web`** («Web · Origen del tráfico»). Cubre `/web/*` y `/api/web/*`. Se da desde `/usuarios`; quien no la tenga no ve nada de la sección.

## Datos
Todo pasa por la función `landings_admin` de Supabase (esquema `landings`), con la **misma operación que usa Norte-KPI**: no hay tablas nuevas. Lo que se crea en un lugar se ve en el otro mientras convivan.

| Variable | Qué es |
|---|---|
| `SUPABASE_URL` | Dirección del proyecto de Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave de servicio. **Es una credencial**: solo en el hosting, como *Sensitive*; la carga una persona, nunca por chat |

Sin ellas, la sección muestra un aviso en vez de datos.

## Código
- `lib/web/`: tipos, catálogo de páginas, métricas, estadística de los tests, acceso a la base (`store.ts`) y motor del recomendador de copy (`copy/`).
- `app/web/`: las pantallas. `app/components/web-tests/`: componentes de Tests A/B.
- Estilos acotados a `.web-links` y `.web-tests` para no tocar el resto de Pulso.

## Para tener en cuenta
- **El catálogo de páginas y los textos originales están duplicados** con Norte-KPI (`lib/web/catalog.ts`). Si cambian en uno, hay que cambiarlos en el otro hasta que Norte-KPI deje de tener Tests A/B.
- No iniciar el mismo test desde los dos lugares a la vez durante la convivencia.
- Origen de cada pantalla: PRs #77 a #81 de este repositorio.
