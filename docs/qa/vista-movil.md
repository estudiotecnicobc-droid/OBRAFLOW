# QA — Vista móvil (tanda 1)

Probar en la vista previa de Vercel con un celular real o DevTools (iPhone 12/13: 390×844; Android 360×800). Repetir en escritorio (≥1280 px).

## Móvil
- [ ] Al entrar a una obra se ve la barra superior (☰, nombre de obra, Guardar) y el contenido ocupa todo el ancho.
- [ ] ☰ abre el menú; tocar fuera lo cierra; elegir una sección navega y cierra el menú.
- [ ] Con el menú abierto, Guardar y Cerrar sesión se ven completos (no tapados por la barra del navegador).
- [ ] Guardar de la barra superior funciona (ícono pasa a ✓).
- [ ] Tablas (Recursos, Catálogo maestro, Recepción de remitos, Documentación, Equipos, Presupuesto) se desplazan horizontalmente sin cortarse.
- [ ] Catálogo maestro → editar material/tarea: el panel lateral abre a pantalla completa y se puede cerrar.
- [ ] Modales (Nuevo proyecto, Invitar usuario, Importar catálogo, Planes) muestran sus botones; si son largos, hacen scroll.
- [ ] No hay scroll horizontal de la página entera.

## Escritorio (regresión)
- [ ] Menú lateral igual que antes; colapsar/expandir funciona y se recuerda.
- [ ] Sin barra superior extra.
- [ ] Paneles laterales de DataAdmin siguen a la derecha con su ancho.

# QA — Presupuesto en el celular (tanda 2)

Probar a 360×740, 390×844, acostado (844×390) y tablet vertical (820×1180). Usar una obra de prueba.

- [ ] Las tres pestañas (Cómputo, Ítems, Costos) entran en una fila.
- [ ] Ítems: tarjetas por rubro, sin scroll lateral ni listas con scroll propio; el rubro queda fijo arriba al recorrer sus ítems.
- [ ] Tocar la cantidad la edita; si viene de una planilla, abre la planilla.
- [ ] ⋮ muestra detalle y acciones; Eliminar pide un segundo toque.
- [ ] El total queda abajo; al tocarlo se ven materiales, mano de obra y el otro total. Cambia con Costo directo / Precio de venta.
- [ ] Rubros abre el índice a pantalla completa; tocar un rubro cierra y lleva a él.
- [ ] «Ver» en Salud del presupuesto abre el rubro y muestra el ítem.
- [ ] Planilla de medición, Editar APU y Análisis de costos: todos los campos a la vista.
- [ ] Imprimir: la hoja entra a lo ancho; Opciones alterna con la configuración. El impreso sale a tamaño normal.
- [ ] iPhone: tocar un campo no acerca la pantalla.
- [ ] Tablet acostada o ventana de 1024 a 1279 px: Presupuesto en tarjetas, como en el celular.
- [ ] Escritorio (≥1280 px): Presupuesto con índice y tabla.

## Análisis de costos: desglose

- [ ] Desplegar una tarea muestra materiales, mano de obra y equipos; la suma da el precio unitario de la fila.
- [ ] «Editar APU» abre el editor de esa tarea; al guardar, cambian el desglose, la fila y el total.
- [ ] Una tarea sin recursos avisa que están sin cargar.
