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

## Línea base, avance y certificados con tareas
- [ ] Con cambios sin guardar en Tareas, «Fijar» pide guardar el plan primero.
- [ ] Con un ítem pendiente, fijar la línea base avisa que falta planificarlo.
- [ ] Fijar la línea base con el plan guardado: en el Gantt de tareas aparece la línea base debajo de cada barra.
- [ ] «Aprobar y pasar a obra» en una obra con plan guardado fija la línea base desde las tareas.
- [ ] Antes de guardar el plan, «Avance» está deshabilitado.
- [ ] Cargar 100 % en el encofrado de una losa desdoblada: la losa queda en 25 % en la tabla.
- [ ] Un hito solo acepta 0 o 100.
- [ ] Corregir una medición de tarea: la original queda tachada en el historial y el ítem se recalcula.
- [ ] En Avance y control, la curva planificada no sube durante el curado; los gastos generales fuera del plan suben parejo.
- [ ] El certificado dice «Certificado provisional — documento interno sin validación contractual», en pantalla y en el impreso.

## Permisos y concurrencia
- [ ] Con rol lector se ve el plan sin botones de edición.
- [ ] Dos pestañas: guardar en una y después en la otra → aviso de conflicto y «Volver a cargar».
- [ ] Borrar un ítem del presupuesto con plan guardado → aviso de ítem quitado; al guardar, desaparece del plan.

## Celular (390 px)
- [ ] Lista, acciones y diálogos de desdoblar, juntar y agregar se usan sin scroll horizontal.

## Avance y control (17-dic)
- [ ] Planificación muestra Tabla y Tareas, sin Seguimiento; «Cargar avance» (y tocar el % en la tabla o «Avance» en Tareas) abre Avance y control en la pestaña Cargar avance.
- [ ] Cargar avance: con plan guardado lista tareas (sin esperas, hitos con bandera) y al final los ítems fuera del plan; sin plan, ítems por rubro. Buscar y filtrar por estado funciona.
- [ ] Registrar una medición con fecha pasada: la fila muestra la última medición y la curva de Cómo va la obra la refleja en esa semana.
- [ ] Obra con % cargados en la tabla sin historial (ej. Casa Gesell): aparece el aviso; «Registrar con fecha» con una fecha elegida los pasa al historial y el aviso desaparece.
- [ ] Cómo va la obra: la frase (al día / atrasada / adelantada), las tres tarjetas y la curva en % coinciden; la línea verde llega hasta «HOY».
- [ ] Detalle técnico muestra BAC, PV, EV, SV y SPI.
- [ ] Gantt de seguimiento abre en Gantt; las filas de la lista quedan alineadas con las barras.
- [ ] Certificados: lista de emitidos o mensaje si no hay.
- [ ] Rol lector: ve las cuatro pestañas; en Cargar avance el botón dice «Historial» y no puede registrar; sin botón «Registrar con fecha».
- [ ] Celular: encabezado, pestañas, aviso y lista sin scroll horizontal.
