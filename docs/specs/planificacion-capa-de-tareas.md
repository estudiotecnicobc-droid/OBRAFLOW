# Spec — Planificación: capa de tareas separada de los ítems del presupuesto

**Fecha:** 15-dic-2026 · **Decisión de Gonzalo:** la tarea de planificación es una entidad propia, vinculada a los ítems del presupuesto; se hace antes de abrir la planificación en la beta; la primera versión incluye desdoblar, juntar, tareas sin costo, sacar ítems del plan y plantillas. Diseño revisado por ChatGPT (chat «Dictamen técnico ObraFlow», 15-dic). Detalle en el proyecto: `claude/planificacion-seguimiento.md` §8.

## Por qué
El presupuesto ordena costo y certificación; el cronograma, cómo y cuándo se ejecuta. No coinciden uno a uno:
- Un ítem son varias tareas en momentos distintos (losa: encofrado, armadura, hormigonado, curado, desencofrado).
- El mismo ítem en sectores distintos (revoque de PB y de planta alta).
- Varios ítems chicos son una sola tarea.
- Hay tareas sin precio (esperas, inspecciones, trámites, hitos) e ítems con precio sin tiempo (seguros, gastos generales).

## Alcance de esta migración (`20261215100000_planificacion_capa_de_tareas.sql`)
Solo base de datos, aditiva. Complementa a `20261214100000` (PR #90): **las dos se aplican juntas en producción**, probadas en staging, con backup y OK de Gonzalo.

| Tabla | Qué guarda |
|---|---|
| `project_plans` | Revisión del plan de la obra (control de concurrencia). |
| `project_tasks` | Tarea: tipo (`work`, `wait`, `milestone`), rubro, sector, orden, duración por rendimiento (cantidad de trabajo, unidad, rendimiento, cuadrillas) o manual, calendario hábil o corrido, «no antes de», plantilla de origen. |
| `project_task_allocations` | Vínculo n:m tarea ↔ ítem: `cost_weight` (% del costo del ítem) y `allocated_quantity` opcional. |
| `project_plan_exclusions` | Ítems con costo y sin tiempo, fuera del cronograma. |
| `project_task_dependencies` | Vínculos FC, CC, FF, CF con desfasaje entre tareas (reemplazarán al JSON de `projects.dependencies`). |
| `task_progress_entries` | Avance por tarea, fechado y append-only, con correcciones (mismo criterio que `progress_entries`). |
| `project_baseline_tasks` / `_allocations` | La línea base fotografía también tareas y asignaciones. |

Cambios sobre tablas de #90: `project_baseline_items` admite fechas vacías para ítems excluidos (`schedule_status`) y `project_baselines.plan_revision`.

## Reglas
- **Estado de cada ítem:** planificado (sus pesos suman 100 %), excluido o pendiente. No se fija línea base con ítems pendientes.
- **Peso económico ≠ cantidad:** en la losa desdoblada cada tarea se mide en su unidad y se reparte el costo; en el revoque por planta se reparte la cantidad y el peso sale de ella.
- **Esperas e hitos** no llevan ítems; un hito dura 0 días y su avance es 0 o 100 %.
- **Escritura solo por funciones** (SECURITY DEFINER, validan empresa y rol owner/admin/editor); lectura por RLS para miembros.
  - `save_project_plan(obra, revisión leída, tareas, asignaciones, vínculos, exclusiones)`: reemplaza el plan entero. Rechaza con `40001` si la revisión cambió. Valida pesos (100 ± 0,01), ítems de la obra, tareas de la obra, esperas sin costo, exclusiones sin asignaciones, vínculos sin ciclos. No deja quitar una tarea con avance.
  - `record_task_progress(tarea, fecha, método, valor, nota, reemplaza, motivo, sincronizar = true)`: registra el avance de la tarea y, si sincroniza, registra con `record_progress` el avance derivado de cada ítem (Σ peso × % de tarea) en esa fecha y en las fechas posteriores en que el ítem ya tenía medición. Sin sincronizar, el ítem se mide aparte (medición contractual distinta).
  - `create_project_baseline_from_plan(obra, nombre, versión del motor, revisión leída, calendario, ítems, fechas de tareas)`: exige la revisión, todos los ítems planificados o excluidos, las mismas tareas que el plan y los mismos ítems y cantidades que el presupuesto. Copia del plan los datos de las tareas, las asignaciones y los vínculos. Las fechas del ítem son el resumen de sus tareas; los excluidos quedan sin fechas.
  - Una obra con plan ya no puede usar `create_project_baseline` (por ítem): un trigger lo rechaza.
- **Inmutable:** la foto de tareas y asignaciones y el avance por tarea no se modifican ni se borran (salvo la cascada al borrar la obra).
- **Claves compuestas** `(id, project_id, organization_id)`: una asignación o un vínculo no puede cruzar obras ni empresas.

## Pendiente (otros PR)
1. Motor: `services/scheduleEngine.ts` recibe tareas; generación automática 1:1 desde el presupuesto (y migración de los vínculos actuales) cuando la obra no tiene plan.
2. Interfaz: desdoblar (etapas o sectores), juntar ítems, esperas e hitos, sacar del plan, plantillas de desdoble, ítems pendientes de planificar, tres totales (presupuestado, en el plan, no distribuido).
3. Adaptar el PR #91 (línea base, avance y curva PV/EV) a tareas.

## Pruebas
`supabase/tests/planificacion/20_capa_de_tareas.sql` (en CI, job «Aislamiento RLS»): permisos por rol, aislamiento entre empresas, inserts y updates directos rechazados, revisión vieja, pesos, esperas con costo, ítems y tareas de otra obra, exclusión y asignación a la vez, ciclos, hitos, línea base con pendientes, revisión vieja, tareas o ítems faltantes, foto con costo repartido una sola vez, excluidos sin fechas, avance por cantidad y por %, derivación al ítem, corrección retroactiva que rehace la historia del ítem, avance sin sincronizar, quitar tareas con y sin avance, cascadas.
