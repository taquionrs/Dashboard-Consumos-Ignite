# Compartir con clientes (link sin login)

En **Cuentas** se puede generar un link para que un cliente vea **solo su tabla de creatividades** sin tener usuario en Pulso. Lo maneja quien tiene la página **Cuentas**.

## Crear, copiar y desactivar
1. En Cuentas, elegí el cliente (o la cuenta publicitaria) en el desplegable «Cuenta».
2. En la tarjeta **Compartir con el cliente**, tocá **Crear link**. Hasta **5 links activos** por cliente o cuenta.
3. **Copiar** el link o **Abrir** para verlo como lo va a ver el cliente.
4. **Desactivar** corta el link al instante: quien lo tenga deja de poder abrirlo. **No vence**: se corta solo desactivándolo.
5. Justo debajo está el **Registro de links generados** (desplegable, cerrado de entrada): todos los links activos de todos los clientes, agrupados por cliente, con Copiar y Abrir. Desactivar se hace desde la tarjeta de arriba.

## Qué ve el cliente
- Una sola pantalla, `/compartido/<código>`, con la tabla de creatividades y tres períodos fijos: **Este mes, Mes pasado y Últimos 28 días**.
- Solo lo suyo: el alcance (cliente o cuenta) lo fija el código, no se puede cambiar desde el link. No ve otras pantallas ni otros clientes.
- La versión del cliente **no lleva** identificadores de cuenta ni de campaña, ni errores técnicos, ni el Hook rate, Hold rate y «Qué hacer» (son análisis interno). Tampoco la segmentación.

## Reglas
- Una **cuenta publicitaria** que tiene campañas de varias comunidades (por ejemplo «TQN - Growing 2 - LC») **no se puede compartir por cuenta**: se comparte por cliente, para que cada uno vea solo lo suyo.
- Requiere Upstash Redis (`KV_REST_API_URL` y `KV_REST_API_TOKEN`): sin la base no se pueden crear links.
- Los links abiertos no se indexan (`noindex`) y no mandan la página de origen.
- Si el cliente usa un Chrome restringido: es una página web común, funciona en cualquier navegador; lo que puede fallar es que su red bloquee el dominio `vercel.app` o las miniaturas de Facebook. Conviene probarlo desde su red.

## Para quien programa
- Reglas y códigos: `lib/compartirCore.ts` (código de 43 caracteres, `validarAlcance`, `cuentaCompartible`, `paraElCliente`). Almacenamiento: `lib/compartir.ts` (Redis: `pulso:compartir:link:<código>` y el conjunto `pulso:compartir:todos`; desactivar borra la clave).
- API de administración: `/api/cuentas/compartir` (permiso Cuentas). `GET ?tipo=cliente|cuenta&id=…` lista los de un alcance; `GET ?todos=1` el registro completo; `POST` crea; `DELETE ?token=…` desactiva.
- API pública: `GET /api/compartido/<código>/creatividades?periodo=month|lastmonth|28d`. El middleware la deja pasar sin login (`isPublicShare` en `lib/access.ts`); responde 404 para un código inexistente, desactivado o mal formado, y vuelve a validar el alcance en cada pedido. Respuestas `no-store`, `X-Robots-Tag: noindex`, `Referrer-Policy: no-referrer`.
- Pruebas: `tests/compartir.test.ts`.
