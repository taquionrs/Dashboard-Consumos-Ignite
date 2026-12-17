# Cómo agregar un documento a la Biblioteca

La Biblioteca (`/biblioteca`, 📚 en el menú) la ve cualquier persona con acceso a Pulso. Regla: **una ficha por cada archivo de `biblioteca/` y un archivo por cada ficha** (lo verifica `tests/biblioteca.test.ts`).

## Pasos
1. Copiá el PDF en `biblioteca/<categoría>/` (`como-usar`, `criterios`, `web`, `reportes`, `tecnica`), con nombre en minúsculas y guiones.
2. Agregá su ficha en `lib/biblioteca.ts` (`DOCUMENTOS`): id, título, descripción de una línea, categoría, serie, versión, fecha, archivo y `vigente`.
3. Versión nueva de algo que ya está: misma `serie`, ficha nueva con `vigente: true` y la anterior pasa a `vigente: false` (queda en «Versiones anteriores»).
4. Corré `npm test`: si falta una ficha o un archivo, avisa cuál.
5. Sumá una entrada en `lib/novedades.ts` si el equipo tiene que enterarse.

## Qué hay que saber
- Los archivos NO están en `public/`: se sirven por `/api/biblioteca/<id>`, que pide sesión de Pulso. Pero **el repo es público** (decisión de Juan, 17/12/2026): cualquiera puede leer los PDF en GitHub. No subas nada con datos de personas, plata o accesos.
- El id forma parte del link: no se cambia una vez publicado.
