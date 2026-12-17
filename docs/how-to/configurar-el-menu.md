# Cómo configurar el menú del encabezado

El encabezado de cada pantalla tiene dos partes:

- **«Perfiles ▾»**: un desplegable con los perfiles que tu cuenta puede abrir, siempre en este orden: **Medios/Ignite, Cuentas, Web, Finanzas**. Marca con «estás acá» el que tenés abierto. No se configura: muestra lo que tus permisos permiten.
- **Enlaces sueltos** (Cortes, Equivalencias, Usuarios): cada persona elige cuáles ve y en qué orden. Es el mismo criterio que el menú de Norte-KPI y del CRM. **Configuración** siempre está visible.

La pantalla de Configuración ya no lista los perfiles (están siempre en el desplegable): solo ordena y oculta los enlaces sueltos.

## Pasos
1. Tocá **⚙ Configuración** en el encabezado (o abrí `/configuracion`).
2. Prendé o apagá cada enlace con su **interruptor**.
3. Usá **↑ ↓** para subir o bajar un enlace.
4. Tocá **Guardar** para aplicar los cambios, o **Descartar** para deshacerlos. Mientras no guardes, el encabezado no cambia; si intentás salir con cambios sin guardar, el navegador te avisa.
5. **Mostrar todo** vuelve a prender todo y **Volver al orden de siempre** restablece el orden (los dos quedan como borrador hasta que toques Guardar).

## Qué hay que saber
- **Es una preferencia de este navegador** (`localStorage`: `pulso_menu_orden` y `pulso_menu_ocultas`). No cambia el menú de tus compañeros ni viaja a otra computadora.
- **No cambia permisos.** La lista solo ofrece lo que tu cuenta ya puede abrir (ver `lib/access.ts` y `/usuarios`). Si alguien pierde un permiso, esa opción desaparece aunque esté prendida en su preferencia.
- **Lo que apagás no se borra:** la pantalla sigue funcionando y se abre con su dirección.
- **«Configuración» siempre está visible**, para que no te puedas quedar sin cómo volver a mostrar lo oculto.
- Con muchos enlaces, el menú del encabezado **se desplaza hacia el costado** en vez de partirse en filas.
- Las pestañas de adentro de cada sección (Campañas, Anuncios… en Medios; Origen, Embudo… en Web) no se configuran acá: siguen según tus permisos.
- Si el navegador no deja guardar preferencias, el cambio vale solo hasta cerrar la pestaña (y la pantalla lo avisa).

## Para quien programa
- Lógica y pruebas: `lib/menu.ts` y `tests/menu.test.ts` (`npm test`, usa `tsx` sin instalarlo).
- Encabezado: `app/components/PerfilesMenu.tsx` (desplegable; va afuera de `.menu-scroll` para que no se recorte) y `app/components/SessionLinks.tsx` (enlaces sueltos). Los perfiles y su orden salen de `PERFILES_ORDEN` y `perfilesDe()` en `lib/menu.ts`. Pantalla: `app/components/ConfiguracionView.tsx` + `app/configuracion/page.tsx`.
- Una sección nueva con enlace en el encabezado se suma en `opcionesDe()` (lib/menu.ts) y en el tipo `current` de `PageChrome`.
