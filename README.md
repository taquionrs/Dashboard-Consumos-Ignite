# Pulso Ignite (V2)

Dashboard interno de Taquión para monitorear consumo de pauta publicitaria multi-cliente (Meta Ads, Google Ads, LinkedIn Ads, TikTok Ads). Next.js + TypeScript, deployado en Vercel.

- **En producción:** https://dashboard-consumos-ignite.vercel.app
- **V1 (mock estático, sin backend):** [`SDD-TAQUION/mockups/dashboard-consumos.html`](../SDD-TAQUION/mockups/dashboard-consumos.html)
- **Spec de producto:** [`SDD-TAQUION/specs/003-dashboard-consumos.md`](../SDD-TAQUION/specs/003-dashboard-consumos.md)

> **Migración en curso:** Pulso suma la sección **Web** (tráfico de las landings: Resumen, Origen, Embudo, Eventos, Links, Tests A/B). Ver [`docs/reference/seccion-web.md`](./docs/reference/seccion-web.md).

## 📚 Documentación

La documentación completa vive en [`docs/`](./docs/index.md), organizada por lo que necesites en el momento:

- **[Tutoriales (Tutorials)](./docs/tutorials/)** — levantar el proyecto por primera vez.
- **[Guías prácticas (How-To Guides)](./docs/how-to/)** — conectar Google Ads, deployar a Vercel, agregar una plataforma nueva.
- **[Referencia (Reference)](./docs/reference/)** — estructura del proyecto, API, variables de entorno, tokens de diseño.
- **[Explicación (Explanation)](./docs/explanation/)** — por qué la arquitectura de datos es así, por qué la UI es una tabla operativa densa, estado y limitaciones actuales.

## Inicio rápido (Quick Start)

```bash
npm install
npm run dev
```

Abrí `http://localhost:3000` — funciona con datos de ejemplo sin ninguna variable de entorno. Guía completa: [levantar el proyecto por primera vez](./docs/tutorials/getting-started.md).

**Acceso:** en producción se entra con el SSO de Taquion (Cloudflare Zero Trust), y cada persona ve solo las páginas que le habilitó un administrador en **Usuarios** (`/usuarios`). Ver [configurar el login con SSO](./docs/how-to/configurar-sso-cloudflare.md). Con `EQUIPO_DATABASE_URL` cargada, eso pasa a decidirse desde Taquion Gluon: ver la sección que sigue.

## Accesos desde Taquion Gluon (base «equipo»)

Pulso puede dejar de decidir con su propia lista quién entra y preguntárselo a la base central «equipo», la que se administra desde Taquion Gluon (el contrato es `docs/contrato.md` del repo `base-equipo`, secciones 4.3 y 4.5). Todo depende de una variable, **`EQUIPO_DATABASE_URL`**: **mientras no esté cargada, Pulso funciona exactamente como hasta ahora.**

Pulso es la plataforma `pulso` de esa base y entra con el rol `equipo_plataformas`, que no lee ninguna tabla: solo pregunta por un mail (`equipo.acceso_a`) y manda su lista (`equipo.sembrar_accesos`). Los niveles de la central son las secciones de Pulso, una por una (`finanzas`, `cuentas`, `campanas`, `anuncios`, `comparacion`, `alertas`, `web`), más `admin`, que quiere decir «ve todas las secciones».

### Qué pasa en cada situación

| Situación | Decide | Qué pasa |
|---|---|---|
| Sin `EQUIPO_DATABASE_URL` | La lista de Pulso | Lo de siempre: entra quien está en `/usuarios`, con sus páginas. |
| La central responde `central = false` (en Gluon, Pulso todavía no está pasado) | La lista de Pulso | Lo de siempre. Además Pulso le copia su lista a la central (la «siembra»): sola, como mucho una vez por hora. `/usuarios` sigue funcionando y muestra cuándo fue la última copia. |
| La central responde `central = true` | La central | Entra quien ella permite, con las secciones de sus niveles (`admin` = todas). Quien no está permitido **no entra aunque figure en la lista de Pulso**. La restricción por dominio deja de aplicar: una cuenta de afuera de Taquion (un proveedor) entra si su líder la habilitó. `/usuarios` pasa a decir «Los accesos a Pulso se administran desde Taquion Gluon» y `/api/users` rechaza las altas, cambios y bajas (409). |
| La central no responde y nunca había mandado | La lista de Pulso | Lo de siempre. |
| La central no responde y ya había mandado | Lo último que dijo la central | A quien ya tenía sesión se le respeta la última respuesta durante 10 minutos. Pasado eso, y para cualquier ingreso nuevo: «No pudimos verificar tu acceso. Probá en unos minutos.» **Nunca se vuelve a la lista de Pulso para dar acceso.** |
| El mail está en `ADMIN_EMAILS` | — | Entra y ve todo, responda o no la central. Es el **acceso de emergencia de Tecnología** (ver abajo). |

A quien no tiene acceso, cuando manda la central, Pulso le dice que se lo pida a quien lidera Ignite o a Tecnología, y que los accesos se administran desde Taquion Gluon.

Lo que conviene saber:

- **Un cambio hecho en Gluon tarda poco más de un minuto, como mucho, en regir en Pulso.** La respuesta de la central se guarda 60 segundos en Upstash (y la decisión, 10 segundos más en memoria) para no ir a la base en cada pedido.
- **Que la central ya mandó queda anotado** en Upstash (`pulso:equipo:centralizado`). No vence y el código nunca lo borra: de eso depende que una caída de la central no le devuelva el acceso a alguien a quien ya se le quitó.
- **`ADMIN_EMAILS` es el acceso de emergencia de Tecnología.** Esas cuentas entran y ven todo sin consultar a la central ni a Upstash, para que una caída no deje a Pulso sin nadie que pueda entrar a ver qué pasa. Cuando manda la central tiene que quedar ahí solo quien cumple ese papel: cualquier otra persona de la lista seguiría entrando aunque en Gluon se le quite el acceso. Tienen que ser cuentas de Taquion: la restricción por dominio sigue valiendo para ellas.
- **Quién puede iniciar sesión lo sigue decidiendo Cloudflare.** Para que entre un proveedor con mail de afuera hay que sumar ese mail a la política de Cloudflare Access de Pulso, además de habilitarlo en Gluon (ver [configurar el login con SSO](./docs/how-to/configurar-sso-cloudflare.md#cuando-los-accesos-se-administran-desde-taquion-gluon)).
- **En qué entornos cargar la variable.** En Production, seguro. Un entorno sin la variable sigue decidiendo con la lista de Pulso, también después del pase: si las vistas previas (Preview) se usan con login real, cargala ahí también. El middleware llama a su ruta interna por la misma dirección del despliegue; si una vista previa protegida (Deployment Protection de Vercel) no lo deja llegar, con la variable cargada y Pulso ya pasado responde «No pudimos verificar tu acceso»: queda cerrada, no abierta.
- **Es una credencial.** `EQUIPO_DATABASE_URL` lleva la contraseña del rol: la carga una persona en el hosting, como *Sensitive*; no va en el repo ni en un chat. Los errores que Pulso deja en el log no la incluyen, ni entera ni por partes.

El código: la decisión, sola y con sus pruebas, en [`lib/accesoCore.ts`](./lib/accesoCore.ts); lo que se guarda en Upstash y la pregunta del middleware, en [`lib/accesoPuente.ts`](./lib/accesoPuente.ts); la conexión a la base, en [`lib/equipo.ts`](./lib/equipo.ts). El middleware corre en Edge y no puede abrir una conexión de Postgres: le pregunta a [`/api/interno/acceso`](./app/api/interno/acceso/route.ts), una ruta que solo él puede llamar (el pedido va firmado con una clave que sale de `SESSION_SECRET`).

### El pase, en orden

1. **Publicar.** Desplegar este código: sin la variable no cambia nada. Después, cargar `EQUIPO_DATABASE_URL` en Vercel (la conexión del rol `equipo_plataformas`, por el pooler en modo transacción) y volver a desplegar.
2. **Sembrar.** No hay que hacer nada: después de ese despliegue, el primer pedido de alguien que no esté en `ADMIN_EMAILS` (o abrir `/usuarios`) le manda a la central la lista de Pulso, y se repite, como mucho una vez por hora, mientras alguien use Pulso. Viaja cada persona de `/usuarios` con sus páginas como niveles, `admin` si es administradora, y las cuentas de `ADMIN_EMAILS` con todo. En `/usuarios` aparece el aviso «Pulso ya le copia esta lista a Taquion Gluon», con la fecha de la última copia.
3. **Revisar en Gluon.** Mirar los accesos de Pulso que quedaron en Gluon y corregir ahí lo que haga falta, sabiendo que:
   - quien es administrador en Pulso viaja con el nivel `admin`, que en la central es «ve todas las secciones» (hoy un administrador ve solo sus páginas, además de `/usuarios`): si no corresponde, hay que sacárselo en Gluon;
   - la siembra solo agrega a quien falta: un cambio o una baja hechos en `/usuarios` después de la primera copia no viajan, y mientras Pulso no esté pasado una persona quitada en Gluon que sigue en `/usuarios` vuelve a aparecer con la copia siguiente. Conviene no tocar `/usuarios` entre la revisión y el pase;
   - es el momento de achicar `ADMIN_EMAILS` a Tecnología y de sumar a la política de Cloudflare los mails de afuera que vayan a entrar.
4. **Pasar el control.** En Gluon, pasar Pulso a integrada (el campo `integrada` de la plataforma `pulso`): la central pasa a responder `central = true` y, en poco más de un minuto, Pulso deja de mirar su lista. Verificar: `/usuarios` dice «Los accesos a Pulso se administran desde Taquion Gluon», una persona habilitada entra con sus secciones y una que no lo está ve el aviso que la manda a pedirlo.

### Volver atrás

- **Desde Gluon:** si Pulso deja de estar integrada, la central responde `central = false` y vuelve a decidir la lista de Pulso, tal como quedó el día del pase, y `/usuarios` vuelve a funcionar. Ojo: la anotación de que la central ya mandó sigue puesta, así que si en ese estado la central deja de responder, Pulso espera («No pudimos verificar tu acceso») en vez de usar su lista.
- **Del todo:** sacar `EQUIPO_DATABASE_URL` y volver a desplegar. Pulso vuelve a decidir con su lista y no mira nada de lo guardado. Para volver a empezar de cero, además, borrar a mano en Upstash la clave `pulso:equipo:centralizado`.

## Qué falta (backlog conocido)

- **Google Ads + Meta Ads + TikTok Ads ya están conectados en vivo vía Windsor.ai** (Finanzas y las 3 vistas de Medios/Ignite) — lo que sigue pendiente es LinkedIn Ads, bloqueado por el plan Basic de Windsor (3 fuentes simultáneas, ya ocupadas — ver [estado y limitaciones](./docs/explanation/estado-y-limitaciones.md#por-qué-linkedin-ads-sigue-siendo-mock)).
- Crear proyecto Supabase (Free) y migrar el almacenamiento de "mock + intento en vivo" a "leer de Supabase" (histórico real).
- Mapeo real cliente↔cuenta — hoy las cuentas reales aparecen por su nombre en la plataforma publicitaria, no por cliente interno de Taquión — ver [estado y limitaciones](./docs/explanation/estado-y-limitaciones.md#todos-los-clientes-del-dashboard-son-ficticios).
- Persistencia/histórico real por día en Finanzas (el gráfico de "Ritmo de consumo" hoy se estima con un patrón semanal genérico sobre el acumulado real).
- Rango de fecha "Personalizado" — todavía no está conectado en ninguna de las 4 vistas, cae a "Este mes".
- Tests automatizados — no hay ninguno todavía.
