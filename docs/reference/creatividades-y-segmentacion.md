# Creatividades y segmentación (Meta)

Dos tarjetas de la pantalla Cuentas que leen Meta Ads por Windsor.ai (conector `facebook`). Campos verificados contra el catálogo público `connectors.windsor.ai/facebook/fields`.

## Análisis de creatividades
Una fila por anuncio con gasto en el período. Se ve en **Cuentas** (`/api/cuentas/creatividades`), en **Medios → Anuncios** (`/api/ads/creatividades`) y, en versión reducida, en el link del cliente. Las tres rutas comparten `lib/creatividadesRoute.ts`; `lib/creatividades.ts` arma los datos.

- **Parámetros:** `range` (igual que el resto de Pulso), `cuenta` (id de cuenta publicitaria) o `cliente` (id de comunidad). Se cachea el período entero y el filtro se aplica después (5 minutos).
- **Columnas:** Creatividad (miniatura), Anuncio (con campaña y fecha de creación), Conjunto de anuncios, Gasto, Valor de compras, Compras web, ROAS, CTR, CPC y Frecuencia; en videos suma Hook rate, Hold rate y Qué hacer. Compras y ROAS aparecen solo si hay. CTR = clics ÷ impresiones; frecuencia = la del período entero.
- **Solo con actividad:** encendido de entrada; deja los anuncios con estado efectivo `ACTIVE` (`ad_effective_status`). Si Windsor no informa el estado, no filtra.
- **Orden:** los más nuevos primero (`ad_created_time`, el «Creado el…»); el encabezado «Anuncio» invierte el orden.
- **Carga:** se consulta sola al abrir la pantalla (botón Actualizar). Si Windsor rechaza algún campo (HTTP 4xx), reintenta con lo básico y avisa qué columnas faltan.

### Hook rate y Hold rate (solo videos, solo interno)
Misma definición que el reporte de pauta de El Enjambre (dic. 2026):

| Métrica | Cuenta | Campo de Windsor |
|---|---|---|
| **Hook rate** | reproducciones de 3 segundos ÷ impresiones (la apertura) | `actions_video_view` |
| **Hold rate** | ThruPlays (15 segundos) ÷ reproducciones de 3 segundos (el desarrollo) | `video_thruplay_watched_actions_video_view` |

- Se piden en una consulta **aparte y no crítica**: si Windsor la rechaza, la tabla sale igual y avisa.
- **Qué hacer** (cortes de referencia: hook 30 %, hold 20 %; con menos de 1.000 impresiones no opina): hook y hold altos = escalar y usar de modelo; hook alto + hold bajo = reeditar el desarrollo; hook bajo + hold alto = cambiar la apertura; los dos bajos = pausar. Constantes `HOOK_CORTE` y `HOLD_CORTE` en `lib/creatividades.ts`.
- **No salen hacia el cliente:** la vista pública no las muestra y `paraElCliente()` las saca de la respuesta (con test).

## Segmentación (solo interna)
Tarjeta «Segmentación: Meta» debajo de las creatividades. `GET /api/cuentas/segmentacion` (mismos parámetros). Un renglón por conjunto de anuncios **con gasto** en el período: edad, género, ubicaciones (y exclusiones), intereses y comportamientos, audiencias (y exclusiones), dónde se muestra (plataformas y posiciones, o «Automáticas») y si tiene Advantage+. Toggle «Solo con actividad» encendido de entrada.

- **Campo:** `adset_targeting` («Ad Set Targeting Spec»), el JSON completo de la API de Meta. `lib/segmentacion.ts` lo lee de forma tolerante: lo que falte simplemente no se muestra. Si Windsor no lo trae para un conjunto, la fila lo dice.
- **Solo interna:** vive bajo `/api/cuentas` (permiso Cuentas); no existe una ruta equivalente bajo `/api/compartido` ni se usa en la vista del cliente.
- **Proyectado vs. ejecutado (2026-12-19):** cada conjunto suma Proyectado, Consumido (%), Ritmo y Remanente. El proyectado es el **presupuesto configurado en Meta**: si la campaña tiene presupuesto propio (CBO) manda el de la campaña y se muestra una vez, en una línea de campaña con el gasto de todos sus conjuntos y esos conjuntos debajo; si no, el del conjunto. Presupuesto diario × días del período; presupuesto total tal cual (no se prorratea). Ritmo con el mismo criterio que Finanzas (cierre proyectado al ritmo actual: más de 110 % sobre-ritmo, menos de 85 % bajo-ritmo). Campos de Windsor: `campaign_daily_budget`, `campaign_lifetime_budget`, `adset_daily_budget`, `adset_lifetime_budget`, pedidos aparte y con `date` (son configuración, no métricas que se sumen). Los diarios y el total del conjunto vienen en centavos y el total de campaña en pesos (según el catálogo de Windsor); `lib/segmentacionPresupuesto.ts` los pasa a pesos. Si Windsor no informa presupuesto, la celda lo dice; nunca se inventa un 0. Pruebas: `tests/segmentacionPresupuesto.test.ts`.
- **Solo Meta:** Windsor no expone la segmentación *configurada* de TikTok ni de Google (solo cortes de lo ya entregado, que es otra cosa).
- Pruebas: `tests/segmentacion.test.ts`, `tests/creatividades.test.ts`.
