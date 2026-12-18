# Permisos por obra — F1 (base de datos)

Decisiones de Gonzalo del 18-dic-2026 (doc del proyecto `claude/usuarios-por-obra.md`, maqueta «ObraFlow — Equipo y permisos»).

## Modelo
- **Empresa** (`organization_members.role`): `owner` y `admin` ven y gestionan todas las obras. Nuevo `member`: entra a la empresa y solo ve las obras asignadas. `editor` y `viewer` conservan su alcance de toda la empresa (roles anteriores; la conversión a `member` es un paso aparte).
- **Obra** (`project_members`): `jefe`, `personal` o `lector`, con cuatro ajustes por persona (`can_view_costs`, `can_edit_budget`, `can_record_progress`, `can_issue_certificates`; `null` = valor del rol).

| Permiso | Jefe | Personal | Lector |
|---|---|---|---|
| view | sí | sí | sí |
| view_costs | sí, ajustable | no | no, ajustable |
| edit_budget (necesita view_costs) | sí, ajustable | no | no |
| edit_plan | sí | no | no |
| record_progress | sí | sí, ajustable | no |
| issue_certificates | sí, ajustable | no | no |
| manage_team (solo personal y lectores) | sí | no | no |

Crear y borrar obras: solo `owner`, `admin` y `editor`. Aprobar y anular certificados: solo `owner` y `admin`.

## Implementación
- `obra_permiso_efectivo(...)`: la tabla de arriba (función pura).
- `obras_con_permiso(permiso)`: obras del usuario actual con ese permiso. Única fuente de verdad; `obra_puede` y `obra_exigir` la usan.
- Políticas **restrictivas** en las 21 tablas de obra: lectura según el nivel (`view`, `view_costs`, o `view_costs`/`issue_certificates` en certificados; las hijas heredan de su tabla padre) y escritura directa con `edit_budget`. Permisivas nuevas para que un `member` escriba donde puede.
- Funciones con control por obra: `save_project_plan`, `create_project_baseline`, `create_project_baseline_from_plan`, `rename_project_baseline` (edit_plan), `record_progress`, `record_task_progress` (record_progress), `issue_certificate` (issue_certificates), `preview_certificate` (view_costs o issue_certificates).

## Pendiente antes de invitar `member` (F2)
- Lectura del plan y del presupuesto sin costos para personal y lectores (vistas o RPC): hoy, sin `view_costs`, no leen `budget_items`.
- Precios del catálogo de la empresa (materiales, mano de obra, APU) para quien no ve costos.
- `freeze_budget_prices` sigue por rol de empresa.
- Interfaz: Empresa › Equipo y permisos, ficha de la persona, Obra › Equipo de la obra; invitaciones con obra y rol.
