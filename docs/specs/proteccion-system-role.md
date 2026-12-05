# Protección de `profiles.system_role`

## Problema
La política `profiles_update_own` (`id = auth.uid()`) y el `GRANT ALL` sobre `profiles` a `anon`/`authenticated` permitían que cualquier usuario registrado ejecutara `update profiles set system_role = 'master_admin' where id = auth.uid()` (o insertara su perfil ya como master_admin). Con eso obtenía escritura y borrado sobre el catálogo maestro (`master_tasks`, `master_materials`, `master_task_*`), `price_indices` y lectura de `audit_log`. Al 4/12/2026 hay un solo master_admin en producción: sin indicios de que se haya usado.

## Cambio (migración `20261205100000_profiles_system_role_guard.sql`)
- Se revoca INSERT, UPDATE, DELETE y TRUNCATE sobre `profiles` a `anon` y `authenticated`; se otorga UPDATE solo de `full_name` y `default_organization_id` a `authenticated`.
- Trigger `trg_guard_profiles_system_role` (defensa en profundidad): si la sentencia la ejecuta `anon` o `authenticated`, un INSERT queda con `system_role = 'user'` y un UPDATE que cambie `system_role` falla con 42501.
- `bootstrap_organization` y `sync_profile_email` (SECURITY DEFINER, dueño postgres) no se ven afectadas. La app no escribe en `profiles` desde el cliente.
- Promover a master_admin sigue siendo por SQL desde el dashboard (`docs/how-to-promote-master-admin.md`).

## Tests
`supabase/tests/admin/run.sh` (también en CI). Sin la migración, el test falla en «autopromoción por UPDATE»; con la migración pasa.

## Rollback
`supabase/rollback/20261205100000_revertir_guard_system_role.sql`.
