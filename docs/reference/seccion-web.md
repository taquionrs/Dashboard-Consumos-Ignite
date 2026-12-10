# Sección Web (tráfico de las páginas)

Desde diciembre de 2026 Pulso también mide el tráfico de las landings y homes (migración desde Norte-KPI). Entrada: `/web`, que abre en Resumen.

| Pantalla | Ruta | Qué muestra | Escribe en la base |
|---|---|---|---|
| Resumen | `/web/resumen` | Visitantes, conversión, scroll, celular, gráfico por día, comparación entre páginas y qué tocan | No |
| Origen del tráfico | `/web/origen` | Fuente, medio y campaña con visitantes y conversión; países | No |
| Embudo | `/web/embudo` | Por página: entran, llegan a la mitad, tocan un botón | No |
| Eventos en vivo | `/web/eventos` | Últimos 100 eventos de 2 días, se actualiza cada 4 s | No |
| Generador de links | `/web/links` | Arma links con UTMs y los guarda en el registro | **Sí**: `utm_create`, `utm_create_many`, `utm_update`, `utm_delete` |
| Tests A/B | `/web/tests` | Crear, iniciar, pausar y terminar tests; resultado e historial; CSV | **Sí**: `experiment_create`, `experiment_update`, `experiment_delete_draft` |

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
