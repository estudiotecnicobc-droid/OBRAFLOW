# QA — Permisos por obra (F1, solo base)

Migración `20261218130000_permisos_por_obra` · rollback `supabase/rollback/20261218130000_revertir_permisos_por_obra.sql` (probado: deja la base sin rastros y se puede volver a aplicar).

## Automático (CI, job «Aislamiento RLS» › Permisos por obra)
- Corre las pruebas de planificación (10–50) **después** de la migración: owner, editor y viewer siguen igual.
- Matriz de roles, ajustes que se ignoran cuando el rol no los admite, y «editar presupuesto» que necesita «ver costos».
- Lectura: dueño, admin, editor y viewer ven todo; jefe solo su obra; sin costos no leen ítems; miembro sin obra y otra empresa no ven nada.
- Escritura: el jefe edita y agrega ítems en su obra y no en otra; el jefe sin costos no edita; el personal no agrega; un miembro no crea ni borra obras; el dueño sigue creando.
- Funciones: el personal carga avance en su obra y no en otra; el lector y el viewer no cargan; el jefe sin costos puede certificar.
- Equipo: el jefe suma lectores a su obra, no a otra, no nombra jefes y no da costos si no los ve; el personal no suma ni saca; no se puede sumar a alguien de otra empresa; salir de la empresa saca de sus obras.
- Mutación: si `obras_con_permiso` le da todas las obras a `member`, la prueba falla.

## En producción (con OK de Gonzalo)
1. Backup. Aplicar la migración.
2. Verificar con transacciones revertidas: dueño y editor ven las mismas obras e ítems que antes; `select count(*) from project_members` = 0.
3. Abrir una obra y cargar un avance con la cuenta de Gonzalo en obraflow.net.
