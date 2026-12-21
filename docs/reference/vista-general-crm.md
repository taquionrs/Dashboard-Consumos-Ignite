# Vista general (copia de lectura del CRM)

Pantalla `/crm`, primera del menú y **pantalla de inicio** de Pulso. Muestra el resumen por cliente que arma el CRM de Comunidades: semáforo de alertas, video por anuncio (Hook y Hold), embudo y eventos de las landings. **Pulso no calcula ese resumen**: se lo pide ya armado al CRM, que es la fuente de verdad, y la pantalla lo avisa arriba («Copia de lectura del CRM de Comunidades…»). No toca la sincronización de Meta de Pulso (Windsor).

## Quién la ve

No se habilita por usuario en `/usuarios`: se deriva del perfil (`veVistaGeneral` en [`lib/access.ts`](../../lib/access.ts)).

- **La ve todo perfil**, y es su pantalla de inicio.
- **No la ve el perfil Finanzas**: la persona cuya **única** página habilitada es Finanzas. Entra directo a su panel, el menú no la muestra y tanto `/crm` como `/api/crm-vista-general` le responden sin acceso.
- Una persona con Finanzas **y** otras páginas (por ejemplo un administrador) sí la ve.
- Al iniciar sesión sin una dirección puntual se entra por `/crm`; las demás direcciones siguen abriéndose directo.

## Qué muestra

Por cliente y período (hoy, 7 días, 30 días o fechas propias, de hasta 366 días):

| Bloque | Qué es |
|---|---|
| Semáforo | Alertas rojas y amarillas del cliente, la principal y el último día con datos de Meta. |
| Video por anuncio | Inversión, impresiones, conversaciones, **Hook** (reproducciones de 3 s ÷ impresiones con video) y **Hold** (thruplays ÷ reproducciones de 3 s). Un dato que no llegó se muestra «—», nunca 0. |
| Embudo | Pasos en orden con valor, fuente y nota. «Entradas al flow» (ManyChat) solo aparece si el cliente lo usa. |
| Eventos de landings | Eventos y visitantes por landing y destino, con nombres legibles (diccionario único en `lib/web/etiquetas.ts`, el mismo que usa la sección Web). El nombre interno se ve al pasar el mouse. Incluye visitas que parecen robots; la sección Web las saca. |

Arriba de todo: aviso de copia, guía corta de primer uso («Cómo se usa»; se abre sola la primera vez y se recuerda **por persona** en la misma base Upstash de Pulso), tarjetas «Qué podés ver en Pulso» (las que la persona no tiene habilitadas aparecen apagadas con «Pedí acceso a un administrador») y ayudas «?» en cada bloque. Fuera de esta versión: el botón «Generar reporte» (PPTX), que vive en el CRM.

## Cómo se conecta

```
Pulso (servidor) ──Bearer CRM_PULSO_TOKEN──► Edge Function «pulso-lectura» (CRM)
                                               └─ con su clave de servicio llama a
                                                  semaforo_clientes() · video_por_anuncio() · embudo_cliente() · eventos_landing_cliente()
```

Pulso **no usa Supabase** ni tiene ninguna clave de la base: solo un token de solo lectura que alcanza para esa función. Se lee desde el servidor (nunca desde el navegador), el token no aparece en ningún mensaje de error y, si el CRM falla, la pantalla muestra un aviso en lugar de romperse.

- Código: [`lib/crmCore.ts`](../../lib/crmCore.ts) (períodos, Hook/Hold, lectura de respuestas), [`lib/crm.ts`](../../lib/crm.ts) (conexión y caché), [`app/api/crm-vista-general/route.ts`](../../app/api/crm-vista-general/route.ts), [`app/components/CrmVistaGeneralView.tsx`](../../app/components/CrmVistaGeneralView.tsx).
- Caché: 10 minutos en Redis (`pulso:crm:<recurso>:…`), porque el CRM sincroniza Meta cada 4 horas. Sin Redis se pide directo cada vez.
- Marca de «guía vista»: `pulso:crm:guia:<email>`.

### Contrato con el CRM

`GET <CRM_PULSO_URL>?recurso=semaforo|video|embudo|eventos[&cliente=<slug>][&desde=AAAA-MM-DD&hasta=AAAA-MM-DD][&comunidad=<uuid>]` con `Authorization: Bearer <token>`. Respuesta: `{ timestamp_update, ultimo_dia_meta, datos: [...] }`. Errores: 400 parámetros, 401 sin token o token malo, 404 cliente, 429 demasiados pedidos, 503 función apagada (falta su token). Las columnas de cada recurso son las de las funciones de base del CRM (db/079 y db/080); la función `pulso-lectura` está en el repo del CRM.

## Variables

| Variable | Descripción |
|---|---|
| `CRM_PULSO_URL` | Dirección de la función: `https://<proyecto>.supabase.co/functions/v1/pulso-lectura`. Tiene que ser `https://`. |
| `CRM_PULSO_TOKEN` | Token de solo lectura (en el CRM se llama `PULSO_LECTURA_TOKEN`; mismo valor). **Es una credencial**: solo en el hosting, como *Sensitive*. |

Sin ellas la pantalla abre y dice que falta conectar Pulso con el CRM.

## Cosas a tener en cuenta

- Si la sincronización del CRM está atrasada, Pulso muestra el mismo atraso: por eso el aviso incluye «último día con datos de Meta».
- Pulso tiene hoy dos fuentes de Meta (Windsor y el CRM) y pueden dar números distintos para un mismo anuncio. Esta pantalla dice siempre que sus cifras vienen del CRM y no se mezclan con las de Medios.
