# Panel de administración — F1 (solo lectura)

## Objetivo
Ver usuarios, cuentas, uso aproximado y salud de los datos desde obraflow.net/admin, solo para `master_admin`. Sin acciones (llegan en F3). Decisiones del 4/12/2026: dentro de la app; las pruebas vencidas siguen activas durante la beta; los registros sin perfil se dejan y se muestran en «Salud».

## Base de datos (`20261205100100_admin_panel_rpc.sql`)
Funciones SECURITY DEFINER, `search_path = ''`, que rechazan con 42501 a quien no es master_admin; ejecución solo para `authenticated`:
- `admin_overview()` → totales, altas por semana (12), ingresos (último inicio de sesión), pruebas y embudo (registrados → email confirmado → obra propia → ≥10 ítems).
- `admin_list_users()` → una fila por usuario de Auth (incluye los que no tienen perfil).
- `admin_list_organizations()` → una fila por empresa, con dueño, miembros, obras, ítems y última actividad.
- `admin_health()` → registros incompletos, perfiles sin empresa, cuentas sin obra propia, suscripciones.
- `admin_catalog_activity(p_desde)` → cambios del catálogo general (`audit_log`) por día.

Las obras de ejemplo se reconocen por el nombre (`Casa de ejemplo%`, igual que `DEMO_NAME`) y no cuentan como obras propias. Nunca se devuelven montos ni contenido de presupuestos.
Requiere la migración de protección de `system_role` (sin ella, cualquiera podía volverse master_admin).

## Front
- `src/features/admin/`: `AdminConsole` (cargado con `React.lazy`, chunk aparte), pestañas Resumen, Usuarios, Cuentas, Catálogo general y Salud.
- Ruta `/admin` resuelta en `App.tsx` (Vercel ya reescribe a `index.html`). Para quien no es master_admin, `/admin` vuelve al inicio sin mostrar nada.
- Acceso: botón «Administración» en Mis proyectos y en el menú lateral (antes «Admin del Sistema»). El panel viejo (`components/AdminPanel.tsx`) se reemplaza: sus pestañas de APU y materiales globales quedan dentro de «Catálogo general».

## Limitaciones conocidas
- «Iniciaron sesión» usa `auth.users.last_sign_in_at`: no registra a quien deja la sesión abierta. La medición real de uso llega en F2 (`app_events`).

## Tests
`supabase/tests/admin/20_admin_rpc.sql` (permisos de común/anónimo y números esperados con datos sembrados) y `src/features/admin/adminFormat.test.ts`.

## Rollback
`supabase/rollback/20261205100100_revertir_admin_panel_rpc.sql`.
