# QA — Planificación por tareas

Requiere la migración `20261215100000` en la base de la vista previa (staging). En producción, sin la migración, la vista **Tareas** no aparece y Planificación queda igual que antes.

## Plan automático
- [ ] Obra sin plan → Planificación → **Tareas**: aviso «Se armó una tarea por cada ítem…», una tarea por ítem con APU.
- [ ] Las fechas de cada tarea coinciden con las de la tabla de Planificación.
- [ ] Los ítems sin APU aparecen en **Pendientes**.
- [ ] «Guardar plan» → queda «guardado»; al recargar la página el plan es el mismo.

## Edición
- [ ] Tocar una tarea abre sus acciones; tocar de nuevo las cierra.
- [ ] Desdoblar una losa o viga de H°A°: se sugiere «Hormigón armado»; el costo repartido marca 100 %; al aplicar quedan 5 tareas encadenadas y el curado cuenta fines de semana.
- [ ] Desdoblar un revoque «Por sectores» con 3 sectores: la cantidad se reparte y las duraciones salen del rendimiento.
- [ ] La suma de costos de las partes es igual al costo del ítem.
- [ ] «Volver a una» deja el ítem como estaba (sin el curado).
- [ ] Juntar tres tareas: una sola tarea con los tres ítems, duración sugerida = suma.
- [ ] Agregar un hito entre dos tareas unidas: queda en el medio y dura 0 días.
- [ ] Agregar una espera de 7 días corridos al final; quitarla une las tareas de nuevo.
- [ ] «Después de»: no ofrece tareas que generarían un ciclo.
- [ ] Sacar del plan los gastos generales: pasa a **Fuera del plan** y su costo a «Sin tiempo».
- [ ] «Volver al plan» y «Planificar» crean una tarea 1:1.
- [ ] «Descartar» vuelve a lo guardado.

## Gantt de tareas
- [ ] «Gantt» muestra una fila por tarea con las mismas fechas que la lista.
- [ ] El curado se ve rayado y cruza el fin de semana; los hitos, como rombo.
- [ ] La ruta crítica en rojo llega hasta la última tarea; una tarea con holgura queda azul.
- [ ] Días, Semanas y Meses cambian la escala; «Hoy» lleva a la fecha actual si está dentro de la obra.
- [ ] Tocar una tarea abre la lista en esa tarea, con sus acciones.

## Permisos y concurrencia
- [ ] Con rol lector se ve el plan sin botones de edición.
- [ ] Dos pestañas: guardar en una y después en la otra → aviso de conflicto y «Volver a cargar».
- [ ] Borrar un ítem del presupuesto con plan guardado → aviso de ítem quitado; al guardar, desaparece del plan.

## Celular (390 px)
- [ ] Lista, acciones y diálogos de desdoblar, juntar y agregar se usan sin scroll horizontal.
