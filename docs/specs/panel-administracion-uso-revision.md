# Panel de administración — uso, revisión de obras, problemas, tráfico y acciones (F2 y F3)

Decisiones de Gonzalo (1/1/2027): el panel muestra el contenido completo de las obras, con precios y márgenes, en solo lectura; la medición se enciende al publicar; entran también «Informar un problema», errores automáticos, acciones de administrador y tráfico.

## Base (`20270101100000_admin_panel_uso_revision.sql`)
- Tablas: `app_events`, `problem_reports`, `app_error_groups`, `app_errors`, `site_visits`, `site_visit_salt`, `project_reviews`, `admin_actions`. RLS sin políticas y sin permisos directos: todo pasa por funciones.
- Triggers en `projects`, `budget_items`, `tasks`, `materials`, `invitations`, `project_certificates` y `task_progress_entries`: registran quién cargó, cambió o eliminó y cuántas filas. Si el registro falla, el guardado sigue.
- El mismo hecho de la misma persona en la misma obra se agrupa en ventanas de 10 minutos. Tope: 1.500 filas por usuario y día. No se registra el uso del administrador.
- Desde la app: `log_event`, `log_client_error`, `report_problem` (con sesión) y `log_visit` (sin sesión, con topes y sin guardar la IP).
- Lectura y acciones: funciones `admin_*`, que rechazan con 42501 a quien no es master_admin. Abrir una obra, revisarla, extender una prueba y dejar una nota quedan en `admin_actions`.
- Conservación: 12 meses (informes de problemas, 24), con `pg_cron` los domingos.

## App
- `src/features/usage/`: mide solo en obraflow.net (en local, `VITE_TRACK_DEV=true`). Los errores se limpian de correos, claves y parámetros antes de enviarse.
- «Informar un problema» en el menú de la obra y en Ayuda. Pantalla de aviso si falla el dibujo de cualquier pantalla.
- Panel: pestañas Uso, Actividad, Obras, Problemas, Tráfico y Registro; fichas de usuario y de cuenta con actividad y acciones.
- La revisión de una obra usa la misma cuenta que el editor (`calculateUnitPrice` y cuadro empresario). Si la obra no tiene márgenes guardados, lo aclara.

## Orden de publicación
1. Migración (con copia de respaldo). 2. Merge. Al revés, el panel nuevo da error y los informes de problemas no se envían; el resto de la app funciona igual.

## Límites
- No hay datos de uso anteriores a la publicación.
- «Exportó o imprimió» cuenta PDF, impresión y Excel de los reportes, no los CSV ni el XML de planificación.
- Los informes no llevan captura de pantalla ni avisan por mail.

## Aceptación de la política (`20270102100000_aceptacion_privacidad.sql`, decisión del 1/1/2027)
- El uso asociado a una cuenta se registra solo si su titular aceptó la versión vigente de la política (1.1). La casilla es obligatoria al registrarse, con email o con Google.
- Las cuentas anteriores no se miden y no reciben ningún aviso. Sus errores técnicos se guardan sin usuario, empresa ni obra.
- Quien se suma con Google desde una invitación no pasa por la casilla: no se mide.
- El panel muestra cuántos aceptaron y marca las obras de cuentas que no aceptaron.
- Las visitas al sitio público siguen igual: no identifican a la persona.

## Segundo factor (`20270103100000_admin_segundo_factor.sql`, 1/1/2027)
- Códigos de 6 dígitos (TOTP) de Supabase Auth. Al abrir el panel se ofrece activarlo; una vez activo, el panel pide el código en cada inicio de sesión.
- El control está en la base: `is_master_admin()` rechaza las sesiones sin código. Alcanza también a la edición del catálogo general y de los índices, aunque se haga fuera del panel: después de iniciar sesión hay que abrir antes el panel e ingresar el código.
- El resto de ObraFlow no pide código.
- Admite más de un dispositivo (pestaña Seguridad). Supabase no da códigos de respaldo: si se pierden todos, se borra el factor desde el panel de Supabase.
