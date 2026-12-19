# QA — Bitácora de obra

Requiere la migración `20261219100000_bitacora_de_obra.sql` aplicada (tabla, función y bucket `obra-log`). Probar en una obra de la empresa «test».

## Entradas
- [ ] Obra › Bitácora aparece en el menú de la obra (no en obras en presupuesto: abre el aviso de etapa).
- [ ] Nueva entrada: los cinco tipos; demora con motivo y días perdidos; tarea del plan opcional; fecha de hoy o anterior (no futura).
- [ ] Fotos: hasta 6, desde el celular abre la cámara; se ven en miniatura; quitar una antes de guardar la borra del almacenamiento; cancelar borra las subidas.
- [ ] Guardar: aparece arriba, con nombre, hora y fotos. Tocar una foto la abre grande.
- [ ] Corregir: pide motivo; la corregida muestra «ver la anterior»; no se puede corregir dos veces la misma.
- [ ] Rol lector (viewer): ve la bitácora, no ve «Nueva entrada» ni «Corregir».
- [ ] Otra empresa no ve nada (probar con otra cuenta).

## Línea de tiempo
- [ ] Se mezclan entradas con avances, certificados y líneas base, por día, del más nuevo al más viejo.
- [ ] Filtros: Entradas, Avance y certificados, Demoras, Con fotos. Período: este mes, mes anterior, toda la obra, fechas.
- [ ] Resumen: entradas, fotos y días perdidos por motivo del período.
- [ ] Demora con días perdidos: «Correr tareas en Planificación» lleva a Planificación.

## PDF
- [ ] «PDF del período» abre una ventana con el diálogo de impresión (permitir ventanas emergentes); Times New Roman, tabla por fecha, anexo de fotos numerado, corrección indicada.

## Celular (390 px)
- [ ] Botón flotante «Nueva entrada»; la carga se abre como hoja desde abajo con botones grandes.
