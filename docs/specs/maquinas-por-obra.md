# Máquinas: propias, alquiladas o del contratista

**Problema.** Los APU cobran cada máquina como alquiler. Quien ya la tiene, o la recibe del contratista, presupuesta de más. La pantalla «Equipos» pedía un costo por hora que un usuario sin experiencia no sabe calcular.

## Decisiones de Gonzalo (30-dic-2026)
- El desgaste de lo propio se cobra por defecto, con opción de no cobrarlo.
- Se elige por obra, no por tarea.
- La pantalla tiene que ser clara y simple para alguien sin conocimientos.

## Reglas
- «Máquinas de la obra» muestra solo lo que piden las tareas del presupuesto. Los días salen de los APU, no se cargan.
- `own` cobra el desgaste, `rent` el alquiler del catálogo (como hasta ahora) y `contractor` $ 0.
- Sin elección, es propia si la empresa ya la tenía cuando creó la obra. Marcar o desmarcar en «Mis máquinas» no cambia obras anteriores. Cambiar el precio o la duración sí recalcula las obras que la usan como propia, igual que los precios de materiales.
- Sin precio de compra (pulidora, lijadora de pisos, proyectora) se pide al elegir «Ya tengo»; mientras tanto se cuenta el alquiler.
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
