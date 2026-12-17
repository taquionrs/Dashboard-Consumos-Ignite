# API de Cuentas (`/api/cuentas`)

Pantalla `/cuentas`. La usa quien tiene la página **Cuentas** (permiso propio desde diciembre de 2026; lo exige `middleware.ts` y se vuelve a verificar en la ruta). Quien ya tenía Finanzas y fue dado de alta antes del cambio conserva Cuentas; los altas nuevos eligen la casilla. **Cortes** y **Equivalencias** siguen con el permiso Finanzas. El link para clientes (`/compartido/<código>`) es la única parte sin login: ver [Compartir con clientes](../how-to/compartir-con-clientes.md).

## `GET /api/cuentas?range=…[&from=…&to=…][&cuenta=<accountId>]`

`range` acepta los mismos valores que el resto de Pulso (`month`, `lastmonth`, `28d`, `custom` con `from` y `to`) y uno propio, `plan`: desde el inicio del plan cargado hasta hoy (tope de 366 días).

Responde el gasto real de **Meta** (vía Windsor) ordenado por marca, ocasión y objetivo (`resumen`), y la ejecución de cada línea del presupuesto (`ejecucion`: ejecutado, porcentaje y saldo). Nunca devuelve datos de ejemplo: si Windsor falla y no hay un resultado reciente, responde error.

## `PUT /api/cuentas`

Guarda el presupuesto del año: `{ inicio: "AAAA-MM-DD", lineas: [{ id?, nombre, monto, marcas[] }] }`. Queda en Upstash Redis (`pulso:cuentas:presupuesto`) con auditoría de quién lo cambió (`pulso:cuentas:presupuesto:audit`, las últimas 100).

## `GET /api/cuentas/organico?range=custom&from=…&to=…`

Orgánico de Instagram, de páginas de Facebook, de TikTok y de YouTube, vía Windsor.ai (conectores `instagram`, `facebook_organic`, `tiktok_organic` y `youtube`), para el mismo período que la pauta. Devuelve `fuentes` (por red: `ok`, `sin_conectar` con el link de Windsor para conectarla, o `error`), `cuentas` (seguidores, seguidores nuevos, alcance, vistas, interacciones y cantidad de publicaciones) y `posts` (hasta 300, los de más interacciones primero). Va aparte de `/api/cuentas` para que una falla del orgánico no tire abajo la pauta.

- **Fuente:** hay que conectar Instagram, Facebook (páginas) y TikTok orgánico como fuentes en la cuenta de Windsor.ai (el plan Basic admite 3 fuentes: hoy están ocupadas por Meta Ads, Google Ads y TikTok Ads). Una red sin conectar no es un error: Windsor responde `no_accounts_configured` y la pantalla muestra el aviso con el link para conectarla; las otras redes se ven normal.
- **TikTok orgánico: últimos 60 días.** Windsor solo informa los últimos 60 días de TikTok orgánico: el período se recorta a esa ventana y la pantalla avisa qué tramo muestra (`rangoTiktok` en `lib/organicoCore.ts`).
- **Casi en tiempo real:** se vuelve a consultar cada 5 minutos como el resto de Pulso. Meta consolida el alcance y las vistas orgánicas con hasta un día de demora.
- **Campos:** salen de la documentación de Windsor. Si Windsor rechaza uno (no existe o está discontinuado), `lib/windsorOrganic.ts` lo saca del pedido, reintenta y deja un aviso con lo que no se pudo leer. Cada consulta es independiente.
- **Métricas por red** (las que pidió el equipo de medios): Instagram y Facebook, gasto en pauta (de la cuenta publicitaria elegida), seguidores, impresiones, alcance y clics en el enlace; TikTok, likes, guardados (favoritos de los videos), compartidos, seguidores y gasto en pauta (`pautaTiktok`: gasto de TikTok Ads por cuenta, emparejado por nombre con la cuenta orgánica); YouTube, suscriptores, likes, compartidos y guardados (altas a listas de reproducción).
- **Seguidores nuevos de Instagram:** Windsor solo informa `follower_count` para los últimos 30 días (sin contar hoy). Se pide aparte del alcance (`reach`) y con el período recortado a esa ventana; si el período es más largo, la pantalla avisa qué tramo se muestra (`rangoSeguidoresNuevosIG` en `lib/organicoCore.ts`). Antes, un período largo hacía que Windsor rechazara el pedido y Pulso lo mostrara como campo discontinuado.
- **Clics en el enlace:** Instagram no informa el clic al enlace de la bio por separado: se usan los toques en el enlace y los botones del perfil (`profile_links_taps`). Facebook suma los clics en enlaces de sus publicaciones (`post_clicks_by_type_link_clicks`). TikTok y YouTube no lo informan.
- **Vista por cliente** (`GET /api/cuentas?cliente=<id>`, ids `comunidad-podcast`, `enjambre`, `la-escapada`, `cortado-en-jarrito`; definidos en `lib/clientesComunidades.ts`): filtra las campañas del cliente por cuenta publicitaria y, si la cuenta se comparte («TQN - Growing 2 - LC»), por una palabra del nombre de la campaña. Devuelve `cliente`, `resumen.total` y `campanasCliente` (una fila por campaña); `ejecucion` va en null porque el presupuesto anual es el de Froneri. En la pantalla, el orgánico se limita a las cuentas cuyo nombre (sin espacios ni signos) contiene el del cliente. Para sumar un cliente nuevo se agrega una fila en ese archivo.

- **Selector único «Cuenta» y overview por anuncio:** la pantalla tiene un solo desplegable «Cuenta» con «Todas las de Meta», las cuentas publicitarias y las comunidades (clientes). Abre en el período «Este mes» (un período largo tarda y hace fallar a TikTok orgánico). Al elegir una comunidad, arriba de la tabla de campañas muestra un resumen de las métricas por anuncio de ese cliente (gasto, impresiones, clics, CTR, CPC, CPM, seguidores ganados, costo por seguidor, resultados y costo por resultado) y sus 5 mejores y 5 peores anuncios por CTR, CPC o costo por seguidor (mínimo 1.000 impresiones, o 5 seguidores para el costo por seguidor). Sale de `GET /api/ads?platform=meta` con el mismo período, filtrado con las reglas de arriba (`lib/clienteAnunciosCore.ts`). Los costos se muestran con 2 decimales.
- **Alcance aproximado:** suma el alcance diario, así que una persona alcanzada dos días cuenta dos veces.

## Creatividades, segmentación y links para clientes

Tres rutas más bajo `/api/cuentas` (todas con el permiso Cuentas). Detalle en [Creatividades y segmentación](./creatividades-y-segmentacion.md):

- `GET /api/cuentas/creatividades`: tabla de creatividades de Meta (una fila por anuncio).
- `GET /api/cuentas/segmentacion`: segmentación configurada en Meta, por conjunto de anuncios. **Solo interna.**
- `GET|POST|DELETE /api/cuentas/compartir`: links para clientes. `GET ?todos=1` devuelve el registro de todos los links activos. Ver [Compartir con clientes](../how-to/compartir-con-clientes.md).

## Planillas de Froneri ocultas

El presupuesto del año, las metas del plan, los gastos fuera de plataformas, el gasto por marca/ocasión/objetivo, «Marca por ocasión» y las campañas sin clasificar están **ocultos** en la pantalla (constante `MOSTRAR_PLANILLAS_FRONERI = false` en `app/components/CuentasView.tsx`): se cargan a mano y se llevan mejor en una planilla aparte. No se borró código ni datos; las rutas de este archivo siguen funcionando. Para volver a mostrarlas, la constante pasa a `true`.

## Metas del plan de medios

Cada línea del presupuesto puede llevar `metas: { impresiones?, alcance?, cpm? }`. `GET` devuelve por línea lo medido en las plataformas (`plataformas`: gasto, impresiones, alcance y CPM, sin lo cargado a mano) y la pantalla lo compara con la meta. El alcance es la suma del alcance de cada campaña, así que sobrestima el alcance único. El alcance de 3 o más contactos y la frecuencia única no se calculan.

## `POST` / `PUT` / `DELETE /api/cuentas/gastos`

Gastos fuera de las plataformas (UGC, envíos, shooting, influencers, otros). Cada uno es `{ fecha, lineaId, categoria, detalle, campana?, monto }` y cuenta contra una línea del presupuesto (por eso el presupuesto tiene que estar cargado). `PUT` lleva además `id`; `DELETE` usa `?id=`. Se guardan en Upstash Redis (`pulso:cuentas:gastos`) con auditoría (`pulso:cuentas:gastos:audit`, las últimas 200). La lista del período vuelve dentro de `GET /api/cuentas` (`gastos` y `gastosPorCampana`), y su suma entra en el ejecutado de cada línea (`aMano` muestra la parte cargada a mano).

## Cómo se clasifica

Se lee el nombre de la campaña (`lib/cuentasCore.ts`, `clasificarCampana`):

`TQN_<OCASIÓN>_META_<OBJETIVO>_…_<MARCA>`

- **Objetivo:** `CONS_AWA` = Awareness, `CONS_VIS` = Consideración, `CONV` o `CON` = Conversión.
- **Ocasión:** lo que va entre `TQN_` y `_META` (tabla `OCASIONES`; una ocasión nueva aparece con su nombre tal cual).
- **Marca:** EPA, Torpedo, Oreo, Kit Kat, Chomp, Sin Parar. Más de una marca, o `MULTI` en el nombre, = **Multimarca**.
- Lo que no se reconoce queda en «Sin clasificar» y se lista aparte.

Una campaña multimarca no se reparte entre sus marcas: para eso hace falta ver el link de cada anuncio (la planilla lo hace a mano). Está pendiente.

## Pendiente (próximos pasos)

TikTok / YouTube / programmatic, orgánico de YouTube, y las visitas a Rappi y PedidosYa como resultado.
