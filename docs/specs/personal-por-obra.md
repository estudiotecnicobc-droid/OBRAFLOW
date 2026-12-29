# Personal: empresa → obra → tarea

**Problema.** «Personal de la obra» solo guardaba cantidades por oficio, sin nombres, fechas ni relación con las tareas: no se sabía quién estaba en qué obra.

## Modelo (`20261229120000_personal_por_obra_y_tarea.sql`)
- `staff`: persona o equipo de la empresa. Nombre u oficio, al menos uno. Es distinto de `crews` y `labor_categories` (receta de costo de los APU) y de los usuarios de la app.
- `project_staff`: sumados a mano a una obra.
- `project_task_staff`: quién hace cada tarea del plan. Puede haber más de uno.
- El personal de una obra es la unión de las dos últimas.
- RLS: leen los miembros de la empresa; escriben dueño, administrador y editor. Claves compuestas: no se cruzan empresas ni obras. Cuando se publique el #128 (permisos por obra), sumar `project_staff` y `project_task_staff` a sus políticas.

## Reglas
- Las fechas no se cargan: salen de `schedulePlan` con el plan guardado y el calendario de cada obra. «Dónde está» lee los planes de las obras con personal asignado que no estén terminadas ni suspendidas.
- Superposición entre obras: avisa, no bloquea. Dos tareas a la vez en la misma obra solo se informan.
- Asignar no cambia costos, frentes ni duraciones.
- Se asigna sobre tareas guardadas. Al desdoblar, juntar o quitar una tarea, su asignación se pierde y se avisa antes de guardar.
- Datos personales (Ley 25.326): solo nombre o apodo y oficio. Eliminar borra de verdad.
- Sin la migración aplicada, la app queda como antes: no aparece «Personal» en Empresa ni en las tareas.

## Afuera de esta etapa
Gantt coloreado por responsable, asistencia, jornales pagados, vínculo con usuarios de la app, descontar tareas ya terminadas al calcular quién está libre.
