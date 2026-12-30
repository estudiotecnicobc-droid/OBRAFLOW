# Planificación — cambiar fechas de una tarea y un solo cronograma

Pedido de Gonzalo (29-dic-2026). Continúa el PR #127 (reprogramar el plan). Sin migración y sin cambios en `ERPContext`.

## Reglas
- Cambiar el inicio mueve la tarea (`startNotBefore`); cambiar el fin o los días deja la duración a mano; cambiar los frentes la recalcula con el rendimiento.
- Si el inicio pedido es anterior a lo que admiten sus vínculos, se avisa y hay que elegir: permitir el solape (se ajusta `lagDays` de esos vínculos) o respetarlos. Un vínculo nunca cambia sin esa elección. Si la anterior es una espera, se advierte.
- Una tarea terminada no se edita; una empezada conserva su inicio. No se aplica un cambio que corra el inicio de una tarea ya empezada.
- «Aplicar al plan» deja el cambio sin guardar, con «Deshacer». «Guardar plan» sigue la regla vigente del Plan Base: se vuelve a fijar hasta el primer avance o certificado.
- Con plan de tareas (guardado o con cambios sin guardar), la Tabla y su Gantt toman fechas, duración, frentes, vínculos y ruta crítica de las tareas. Los ítems sin tareas dicen «Fuera del plan».
- El ancho de las barras del Gantt va de inicio a fin en días corridos.

## Código
- `services/reprogram.ts`: `editTaskDates`. `services/taskPlan.ts`: `itemDependenciesFromPlan`; `criticalTasks` sin recalcular el plan en cada vínculo.
- `components/planning/TaskDatesDialog.tsx`, compartido por Tabla, Gantt y Tareas desde `Planning.tsx`.

## Afuera
Arrastrar barras; motivo e historial de reprogramaciones (tabla nueva); pasar al plan los cambios de cómputo del presupuesto.
