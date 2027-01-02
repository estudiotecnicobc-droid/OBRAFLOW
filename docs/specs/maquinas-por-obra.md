# Máquinas: propias, alquiladas o del contratista

**Problema.** Los APU cobran cada máquina como alquiler. Quien ya la tiene, o la recibe del contratista, presupuesta de más. La pantalla «Equipos» pedía un costo por hora que un usuario sin experiencia no sabe calcular.

## Decisiones de Gonzalo (30-dic-2026)
- El desgaste de lo propio se cobra por defecto, con opción de no cobrarlo.
- Se elige por obra, no por tarea.
- La pantalla tiene que ser clara y simple para alguien sin conocimientos.

## Cambio tras la prueba de Gonzalo (1-ene-2027)
No le resultó fácil: había que desplazarse para ver el precio, no quedaba claro qué hacer y en el presupuesto no se veía dónde agregar una herramienta.
- Cada opción («Es mía», «La alquilo», «Del contratista») muestra lo que suma a la obra, en el mismo renglón de la máquina.
- El presupuesto tiene un botón «Máquinas» y el nombre de cada máquina debajo de la tarea que la usa. Abren un panel sin salir del presupuesto.
- «Agregar máquina» suma una que las tareas no piden: queda como ítem con su tarea «Máquina: …» en el rubro 95, con el alquiler como único insumo. Sigue las mismas reglas de quién la pone. Si no está en el listado, el usuario escribe nombre y precio por día, y no se elige quién la pone.
- «Mis máquinas» muestra precio y desgaste de todas, no solo de las marcadas.

## Reglas
- «Máquinas de la obra» muestra lo que piden las tareas del presupuesto más lo agregado a mano. Los días de las tareas salen de los APU, no se cargan.
- `own` cobra el desgaste, `rent` el alquiler del catálogo (como hasta ahora) y `contractor` $ 0.
- Sin elección, es propia si la empresa ya la tenía cuando creó la obra. Marcar o desmarcar en «Mis máquinas» no cambia obras anteriores. Cambiar el precio o la duración sí recalcula las obras que la usan como propia, igual que los precios de materiales.
- Sin precio de compra (elevador de placas, pulidora, lijadora de pisos, proyectora) se pide al elegir «Ya tengo»; mientras tanto se cuenta el alquiler.
- El APU y el catálogo de la empresa no se modifican. El ajuste se hace en memoria, en `useObraMaterialsMap`, que usan presupuesto, análisis de costos, inicio, planificación y reportes. `ERPContext` no se toca.
- Lo propio y lo del contratista no va a la lista de compras ni al pedido de cotización.
- Los insumos se reconocen por el comienzo de su nombre en el Catálogo ObraFlow: las copias de las empresas no guardan código. Si la empresa renombra el insumo, se sigue contando como alquiler.

## Desgaste por día
precio × (1 − residual) ÷ vida útil × (1 + reparaciones) + precio × 7 % ÷ (2 × días de uso al año)

Residual 10 %, reparaciones 60 % e interés: Res. Conj. 681/2002 y 199/2002, de equipos viales, como referencia. Andamio y puntales: reparaciones 10 %. Un mes son 30 días en obra. Un cuerpo de andamio equivale a 10 m², la relación entre los dos precios del catálogo. **Vida útil y uso anual son estimados, a validar**; también los precios de amoladora y guinche.

## Base (`20261230120000_maquinas_por_obra.sql`)
`company_equipment` y `project_equipment`, con RLS: leen los miembros, escriben dueño, administrador y editor. Sin la migración aplicada, la app queda como antes. Cuando se publique el #128, sumar `project_equipment` a sus políticas.

## Afuera de esta etapa
Herramientas de mano como porcentaje de la mano de obra, máquinas con operador, recepción de remitos (sigue listando el alquiler) y limpieza de los equipos repetidos de la base global.
- Elevador de placas: opcional, no está en ningún APU. Se suma con «Agregar máquina». Necesita la migración `20270103120400`; sin ella figura «Sin precio».
