# Auditoría de seguridad — Obraflow (2026-12-12)

- **Rama**: `audit/seguridad-20-puntos` (desde `origin/main` en `92dacf3`).
- **Modo**: solo lectura. Consultas SELECT contra producción (`gbewodztwewgrhsoavmg`) vía MCP, build local y lectura del repo.
- **Alcance**: 20 puntos pedidos + 4 extras.
- **Secretos**: no se imprimen valores de claves vivas. Solo tipo, archivo, commit, fecha y los primeros 4 caracteres.

---

## 0. URGENTE

### U1 · `SUPABASE_SERVICE_ROLE_KEY` viva comprometida en el historial de git

- **Tipo**: JWT firmado `role=service_role` del proyecto Supabase `gbewodztwewgrhsoavmg` (= producción).
- **Prefijo**: `eyJh…`
- **Archivo donde quedó la clave en claro**: `supabase/seeds/seed-demo-dataset.ts` (eliminada del árbol actual en el commit `1a453c5`, pero **sigue visible en el historial**).
- **Primer commit que la introdujo**: `8cd24ab` ("first pull"), 2026-04-15, autor `Arq. Gonzalo`.
- **Expiración del JWT** (payload): `exp = 2088149026` → **año 2036**. Es decir, **sigue siendo válido hoy** salvo que se rote.
- **Impacto**: con esa clave cualquiera puede bypass total de RLS en producción (leer/escribir/borrar cualquier tabla de cualquier empresa, incluidas `organizations`, `profiles`, `master_materials`, etc.).

**Acción manual que tiene que hacer Gonzalo**:
1. Entrar al dashboard de Supabase del proyecto `Obra Flow` (`gbewodztwewgrhsoavmg`).
2. Rotar la **Service Role Key** (Settings → API → Rotate secret key).
3. Actualizar las variables de entorno del lado servidor donde esté en uso: Vercel (api/sync-indices y cualquier otro), Supabase Edge Functions (`billing-*`), y los scripts locales / de CI.
4. Opcional pero recomendado: reescribir el historial de git para que la clave desaparezca (git filter-repo o BFG) y forzar un push coordinado — es destructivo, hay que hacerlo con cuidado.

> No rotar desde esta auditoría. Lo flagueamos acá y queda para Gonzalo.

### U2 · Protección de `profiles.system_role` aplicada en producción pero el commit no está en `main` (drift)

- La migración `20261205100000_profiles_system_role_guard` **ya corre en producción** (verificado: trigger `trg_guard_profiles_system_role` activo y los GRANT por columna en `profiles` solo cubren `full_name` y `default_organization_id`).
- El commit que la generó (`bbbe8aa`, rama `fix/profiles-system-role`) y la migración correspondiente **no están en `origin/main`**. Lo mismo pasa con `20261205100100_admin_panel_rpc` (rama `feat/admin-panel-f1`).
- Riesgo real de escalada: **mitigado hoy** por la protección en la DB. Pero:
  - cualquiera que haga `supabase db reset` o recree el entorno desde el repo **no va a tener la protección**,
  - cualquier nuevo entorno (staging, QA) que se levante desde `main` arranca inseguro.
- **Acción**: mergear las PRs correspondientes a `main` (o cherry-pickear ambas migraciones) para alinear repo ↔ producción. Ver Extra B.

---

## 1. Tabla resumen

| # | Punto | Estado | Riesgo | Esfuerzo |
|---|---|---|---|---|
| 1 | Ocultar API keys | Resuelto | — | — |
| 2 | Eliminar secretos de Git | Falta (histórico) | **Alto** | M (rotación + rewrite) |
| 3 | Key pública para la base | Resuelto | — | — |
| 4 | Row-Level Security | Parcial | Medio | M |
| 5 | Encriptar datos sensibles | Resuelto | Bajo | — |
| 6 | Forzar la autenticación | Parcial | Medio | S |
| 7 | Restringir acceso a registros | Parcial | Medio | M |
| 8 | Bloquear manipulación de campos | **Parcial (drift)** | **Alto** | S |
| 9 | Proteger la sesión | Parcial | Medio | S |
| 10 | Hashear contraseñas | Parcial | Medio | S |
| 11 | Rate limiting | Parcial | **Alto** (Gemini) | S |
| 12 | Protección contra bots | Falta | Medio | S |
| 13 | Parametrizar queries | Resuelto | Bajo | — |
| 14 | Validar inputs | Parcial | Medio | M |
| 15 | Sanitizar contenido | Parcial | Medio | S |
| 16 | Restringir archivos | Resuelto | Bajo | — |
| 17 | Devolver solo datos necesarios | Parcial | Bajo | M |
| 18 | Security headers | **Falta** | **Alto** | S |
| 19 | Forzar HTTPS | Resuelto | Bajo | — |
| 20 | Escanear dependencias | Parcial | **Alto** (xlsx) | M |
| A | Backups | No verificable | — | — |
| B | Migraciones ↔ producción | Falta (drift) | Medio | S |
| C | CORS Edge Functions | Parcial | Bajo | S |
| D | Logs | Resuelto | Bajo | — |

---

## 2. Detalle por punto

### 1. Ocultar API keys — **Resuelto**

- Variables `VITE_*` usadas: solamente `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (`services/supabaseClient.ts:3-4`, `api/sync-indices.ts:106`, `api/market-prices.ts:11`).
- La key que termina en el navegador es `sb_publishable_…` (anon/publishable). Está diseñada para ser pública.
- **Gemini corre del lado del servidor** en Vercel Function (`api/market-prices.ts:63-91`), autenticada con token de Supabase (`isLoggedUser(token)`, `api/market-prices.ts:10-16`). La `GEMINI_API_KEY` no se expone al cliente.
- `npm run build` + grep sobre `dist/`: cero coincidencias de `AIzaSy`, `sk-`, `sb_secret_`, `service_role`, `eyJhbGciOi`. Solo aparece la publishable key (esperado).

### 2. Eliminar secretos de Git — **Falta (histórico)** · Riesgo **Alto**

- `.env.local` fue commiteado una sola vez (commit `f9197f1`, 2026-04-15) con URL y publishable key. Las dos son safe-by-design.
- **El riesgo real está en U1**: un JWT `role=service_role` fue commiteado en `supabase/seeds/seed-demo-dataset.ts` en `8cd24ab` (2026-04-15) y removido en `1a453c5` (2026-10-17). Sigue visible en el historial y sigue siendo válido hasta 2036.
- `.gitignore` cubre `*.local`, con lo cual `.env.local` nuevo queda ignorado. ✓
- **No se escaneó el repo viejo** `github.com/estudiotecnicobc-droid/Gestion-de-Obras` (no accesible desde esta sesión). Queda pendiente para Gonzalo.

### 3. Key pública para la base — **Resuelto**

- `services/supabaseClient.ts:10` instancia el cliente con `VITE_SUPABASE_ANON_KEY` (publishable).
- `service_role` solo aparece en:
  - `supabase/functions/_shared/supabaseAdmin.ts:3-7` (Edge Function, `Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')`),
  - `scripts/seedGlobalCatalog.ts:33`, `scripts/cost-versioning/shared/client.ts:21`, `supabase/seeds/seed-demo-dataset.ts:23` — todos leen de `process.env` y corren offline / en CI.
- No hay `createClient` con service_role en `src/` ni en `components/`.

### 4. Row-Level Security — **Parcial** · Riesgo **Medio**

Verificado en producción con el MCP de Supabase:

- **Todas** las tablas de `public` tienen RLS habilitada (consulta: `pg_class.relrowsecurity`, 0 resultados sin RLS).
- Tablas con RLS pero **sin policies** (2 en `public`):
  - `master_materials_precio_comercial_backup` — tabla de respaldo, debería tener policy "solo master_admin" o directamente ser movida fuera de `public`.
  - `v_org_uuid` — figura como tabla (relkind='r'), no como view. Nombre sugiere que era pensada como view.
- Políticas con `qual = true` o para rol `public`/`anon`:
  - `plan_entitlements` → SELECT público (listado de features por plan, tolerable para landing).
  - `price_index_sync_runs`, `price_indices` → SELECT para `authenticated` sin filtro de tenant. Estos son índices económicos compartidos (CAC, INDEC), probablemente OK por diseño. Confirmar con producto.
  - `subscription_plans` → SELECT público (precios de planes). OK.
  - **No se detectó ninguna policy de escritura con `qual = true` ni abierta a `anon`.**
- **Vistas sin `security_invoker`**: 0 vistas en `public` (`pg_class` con `relkind in ('v','m')` devuelve vacío).
- **Funciones `SECURITY DEFINER` sin `search_path`**: 0 (todas tienen el `proconfig` con `search_path=…`). ✓
- **RPCs ejecutables por `anon`** (sin `SECURITY DEFINER`, invoker): `calc_index_variation`, `calculate_consolidated_resources`, `detect_duplicate_apu_codes`, `get_apu_technical_report`, `get_org_uuid`, `repair_master_task_material_prices`, `resync_org_material_prices`. Las que leen datos de org (`get_apu_technical_report`, `calculate_consolidated_resources`, `detect_duplicate_apu_codes`) se salvan porque son SECURITY INVOKER (RLS sigue aplicando), pero igual deberían requerir `authenticated` para reducir superficie.
- **Tablas relacionales sin `organization_id` propio** verificadas: `budget_template_items`, `master_task_equipment/labor/materials`, `catalog_task_yields`, `task_crew_yields`, `audit_log`, `stripe_webhook_events`, `plan_entitlements`, `price_index_sync_runs`, `price_indices`, `subscription_plans`, `profiles`, `cost_index_values`. Todas filtran por JOIN con la tabla madre y `is_org_member()` / `is_org_member_with_role()`. Ninguna quedó con política abierta.
- **task_dependencies** (mencionada en el prompt): no existe esa tabla; no hay ninguna con nombre `*dependencies*`. El motor Gantt almacena vínculos en otro formato — confirmarlo con producto si es foco de la próxima iteración.
- **Advisors de Supabase (security lint)** adjuntados en bruto: 2 `rls_enabled_no_policy`, 34 `authenticated_security_definer_function_executable` (patrón esperado para RPCs como `bootstrap_organization`, `accept_invitation`, `is_master_admin`, etc. — todas hacen el check interno de `auth.uid()` / `is_master_admin()`, verificado abajo), 1 `auth_leaked_password_protection` (ver punto 10).

**Arreglo propuesto**:
- Agregar policy "solo master_admin" (o drop) a `master_materials_precio_comercial_backup` y `v_org_uuid`.
- `REVOKE EXECUTE … FROM anon; GRANT EXECUTE … TO authenticated` para las 7 RPCs identificadas.

### 5. Encriptar datos sensibles — **Resuelto** · Riesgo **Bajo**

Columnas con posible PII, identificadas con `information_schema.columns`:
- `profiles.email`, `profiles.full_name` — datos del usuario registrado.
- `projects.address` — dirección de la obra.
- `organization_subscriptions.billing_email`, `stripe_customer_id`, `stripe_subscription_id`.
- `invitations.invited_email`, `invitations.token`.

**No se guardan** en tablas propias: teléfono, CUIT/CUIL, nombre/email/teléfono de clientes finales. No hay tokens de terceros en texto plano; Stripe guarda IDs, no claves.

El cifrado en reposo lo da Supabase a nivel disco. **No proponemos column-encryption** — el volumen y sensibilidad no lo justifican.

**Registro de bases de la Ley 25.326** (Argentina): habría que declarar la base "Usuarios de Obraflow" (email, nombre, dirección de obra). Es acción de Gonzalo, no del repo.

### 6. Forzar la autenticación — **Parcial** · Riesgo **Medio**

- **Rutas**: la SPA está detrás de un gate en `src/App.tsx` (loading → auth → project). Sin sesión no se cargan datos reales.
- **Edge Functions**: no se encontraron `verify_jwt = false` en `supabase/config.toml` ni en ninguna función. Todas las funciones (`billing-create-checkout`, `billing-create-portal`, `billing-webhook`) **validan el token Supabase o la firma de Stripe** antes de operar (`billing-create-checkout/index.ts:32-48`).
- **RPCs ejecutables por `anon`**: ver punto 4. `bootstrap_organization`, `is_master_admin`, `get_invitation_by_token`, `accept_invitation`, `admin_list_users` — todas verificadas: `has_function_privilege('anon', …) = false`.
- **Confirmación de email**: `supabase/config.toml:228` → `enable_confirmations = false` (en config local). En prod habría que confirmarlo en el dashboard — si estuviera igual, cualquiera crea una cuenta con un email ajeno sin probar que es suyo. **Pendiente de verificar con Gonzalo en el panel**.
- **Panel `/admin`**: existe (rama `feat/admin-panel-f1` ya aplicada en prod vía migración `20261205100100_admin_panel_rpc`). Las RPCs `admin_list_users`, `admin_list_organizations`, `admin_health`, `admin_overview`, `admin_catalog_activity` son **todas `SECURITY DEFINER` y hacen `if not is_master_admin() then raise exception …`** internamente (verificado por `prosrc` contiene `is_master_admin`). La protección real vive en la base, no solo en la UI. ✓

### 7. Restringir acceso a registros — **Parcial** · Riesgo **Medio**

- Existe la suite de aislamiento `supabase/tests/rls/02_aislamiento.sql` que corre en CI (job `rls` de `.github/workflows/ci.yml:33-56`). Crea dos actores en dos empresas y valida que el actor A no lea / escriba / borre datos de B por cada tabla.
- La suite **mantiene una lista `_t.conocidos`** de fugas ya conocidas y "aceptadas". No se corrió en esta auditoría (requiere Supabase local levantado) — no puedo decir qué hay en esa lista hoy sin ejecutarla.
- Las policies inspeccionadas (puntos 4 y 8) se ven correctas: todas las lecturas pasan por `is_org_member(organization_id)` o un EXISTS con la tabla madre.

**Arreglo propuesto**:
- Correr `supabase/tests/rls/run.sh` localmente, dejar el reporte en el PR y, si quedó alguna entrada en `_t.conocidos`, resolverla o justificarla.

### 8. Bloquear manipulación de campos — **Parcial (drift)** · Riesgo **Alto**

Verificado en producción con `information_schema.column_privileges`:

- **`profiles.system_role`**: `has_column_privilege('authenticated','public.profiles','system_role','UPDATE') = false`. **No se puede modificar desde el cliente**. El trigger `trg_guard_profiles_system_role` también está activo (verificado en `pg_trigger`).
- `profiles` en general: GRANT UPDATE solo en `full_name` y `default_organization_id` para `authenticated`. ✓
- **`organization_members.role`**: hay GRANT INSERT/UPDATE para `authenticated` **y** `anon`. La protección real vive en la policy `org_members_update_role`: `qual = is_org_admin(organization_id) AND role <> 'owner'`, `with_check = is_org_admin(…) AND role IN ('admin','editor','viewer')`. No se puede escalar a `owner` desde cliente. ✓
- **`organizations.name/slug/id`**: GRANT INSERT/UPDATE abierto, pero la policy `organizations_update_member` requiere `is_org_admin(id)`. ✓ No hay policy de INSERT desde cliente — se crea vía `bootstrap_organization` (SECURITY DEFINER).
- **`organization_subscriptions.plan_id/status/trial_ends_at`**: GRANT INSERT/UPDATE abierto a `authenticated` y `anon`. Policies: solo `org_sub_select_own` (SELECT por miembros) y `org_sub_service_all` (ALL para `service_role`). **No hay policy de UPDATE para `authenticated`**, con lo cual cualquier UPDATE desde cliente queda sin fila que lo autorice → RLS lo rechaza. ✓
- **`invitations.role`**: check constraint limita a `admin/editor/viewer` (no `owner`). ✓ INSERT/DELETE requieren `is_org_admin`. No hay policy UPDATE → se rechaza. ✓

**Drift entre repo y prod**: la migración que hace todo esto (`20261205100000_profiles_system_role_guard`) está aplicada en prod pero **no en `main`**. Ver U2.

**Arreglo propuesto**: ver el prompt en §4.

### 9. Proteger la sesión — **Parcial** · Riesgo **Medio**

- `services/supabaseClient.ts:10`: `createClient(url, anonKey)` sin opciones extra. Por defecto supabase-js guarda la sesión en `localStorage` con `autoRefreshToken: true`, `persistSession: true`. **El token es robable por XSS si lo hay.**
- `supabase/config.toml:166` → `jwt_expiry = 3600` (1 hora). Refresh rotation está en `true`.
- `signOut()` (`context/AuthContext.tsx:198-200`) usa `supabase.auth.signOut()` sin pasar `{ scope: 'global' }` — por defecto es `global` en las versiones recientes de supabase-js, con lo cual sí revoca el refresh token del lado servidor. OK.
- **Superficie XSS** (listado completo):
  - `components/BudgetEditor.tsx:415` → `el.innerHTML` (lectura para imprimir).
  - `components/ManagementPanel.tsx:42` → `el.innerHTML` (ídem).
  - `utils/printDocument.ts:176` → `win.document.write(`…${title}…${html}…`)`. El `html` ya viene renderizado por React (safe), pero **`title` se interpola crudo** en `<title>` — si `title` es un nombre de proyecto controlado por el usuario, hay XSS en la pestaña de impresión.
  - `src/features/material-calculator/ReportPreviewModal.tsx:307` → `w.document.write(html)`.
  - `src/features/budgets/components/budgetVersionReport.ts:97` → `w.document.write(html)`.
  - `src/features/reports/ReportsHub.tsx:287` → `printDocument({ title, html: sheetRef.current.innerHTML, … })`.
  - `src/features/material-calculator/engine/chandias.ts:61` → `new Function(...keys, 'return (…)')(...vals)` para evaluar fórmulas del catálogo. Comentario en línea aclara que las fórmulas son del catálogo propio. **Si el catálogo global se puede editar desde la UI, se abre superficie** — hoy solo lo escribe `master_admin`, con lo cual el riesgo real es bajo pero no nulo (un master_admin comprometido ejecuta JS en todos los clientes).
- No se encontraron `dangerouslySetInnerHTML` ni `eval(`. ✓

**Arreglo propuesto**:
- En `printDocument`, escapar `title` antes de interpolarlo.
- Evaluar mover el eval de fórmulas Chandías a un intérprete acotado (mathjs limitado) o whitelistear tokens.

### 10. Hashear contraseñas — **Parcial** · Riesgo **Medio**

- No se guardan contraseñas fuera de Supabase Auth (no hay tablas `user_passwords`, `credentials`, ni hashes propios).
- `supabase/config.toml:183` → `minimum_password_length = 6` (bajo). Recomendado 8 o más.
- `password_requirements = ""` (sin complejidad exigida).
- Advisor de Supabase (prod) reporta: **`auth_leaked_password_protection` desactivado**. Activar el check contra HaveIBeenPwned desde el dashboard (Auth → Settings) es gratis en plan Pro.

### 11. Rate limiting — **Parcial** · Riesgo **Alto**

- Supabase Auth (`config.toml:198-212`): `sign_in_sign_ups = 30` / 5 min / IP, `token_refresh = 150` / 5 min / IP, `email_sent = 2` / hora. Son valores por IP, bajos pero bypaseables con pool de IPs.
- **Gemini** (`api/market-prices.ts`): la function no tiene rate limit propio **por usuario ni por organización**. La única barrera es `isLoggedUser(token)`. Un trial logueado puede disparar cualquier cantidad de consultas y hacer gastar la cuota de Google AI Studio.
- Edge Functions de billing: naturalmente poco frecuentes pero sin rate limit propio.

**Acción manual de Gonzalo**:
- Setear un budget cap en Google AI Studio / Cloud Billing para la API Key de Gemini.
- Idealmente agregar un counter por `org_id + día` en una tabla y rechazar si pasa un límite.

### 12. Protección contra bots — **Falta** · Riesgo **Medio**

- `supabase/config.toml:214-218` tiene el bloque `[auth.captcha]` **comentado** (no habilitado).
- `grep -r hcaptcha|turnstile` en el repo: 0 matches.
- Un bot puede crear cuentas trial a voluntad; combinado con §11 (Gemini sin rate limit) es un vector de abuso real.

**Arreglo propuesto**: habilitar Turnstile (Cloudflare, gratis) y configurar la secret key en Supabase Auth → Captcha. Es trivial.

### 13. Parametrizar queries — **Resuelto** · Riesgo **Bajo**

- Funciones SQL con `EXECUTE format` encontradas: `supabase/migrations/20261101000000_baseline_produccion.sql:2535` (y versiones archivadas 069/071). Todas usan `%s` con identificadores que vienen de `pg_catalog` (no input de usuario). No es inyectable.
- Front: `.or()` con template encontrado en 2 lugares:
  - `services/masterMaterialsService.ts:84` → `.or(`organization_id.eq.${organizationId},organization_id.is.null`)`.
  - `services/resourcesService.ts:36` → ídem.
  - `organizationId` viene de `AuthContext` (UUID validado). Riesgo bajo mientras no se usen inputs libres. No se encontraron `.textSearch()` ni `.filter()` armados con strings libres.

### 14. Validar inputs — **Parcial** · Riesgo **Medio**

- **No hay zod / yup**: 0 archivos importan zod o yup. Toda la validación es ad-hoc (`parseFloat`, `if (!x)`).
- Check constraints en la base sí cubren bastante: cantidades > 0 (`materials.conversion_factor`, `master_materials.conversion_factor`, `master_task_materials`, `supplier_products.unit_factor`, `price_observations.normalized_price`), roles en whitelist (`organization_members.role`, `invitations.role`, `profiles.system_role`), mes/año (`cost_index_values.period_month BETWEEN 1 AND 12`). ✓
- **Importación de precios (CSV)**: hay toda una pipeline (`price_import_batches`, `price_import_rows`) con validación explícita de tipo (`source_format = 'csv'`), delimitador (`,`/`;`/tab), tamaño (`<= 100 MiB`), filas (`raw_rows >= 0`), status en whitelist. ✓
- **Formularios**: faltan validaciones en el front para strings largos y rangos en algunos lugares (ver Top 5).

### 15. Sanitizar contenido — **Parcial** · Riesgo **Medio**

- React escapa todo por defecto. No hay `dangerouslySetInnerHTML`.
- **Exportación Excel** (`src/features/reports/exportXlsx.ts`): **no neutraliza celdas que empiezan con `=`, `+`, `-`, `@`**. Si un nombre de rubro o descripción empieza con `=cmd|'…'!A1`, al abrir el Excel se ejecuta. Es la clásica *formula injection*.
- `utils/printDocument.ts`: ver §9, el `title` se interpola crudo.
- Gemini → UI: `api/market-prices.ts` fuerza `response.text` como string; el consumidor lo parsea como JSON. Si falla el parseo, se muestra como texto plano (React escapa). ✓

### 16. Restringir archivos — **Resuelto** · Riesgo **Bajo**

Buckets de Storage en prod:
- `project-covers` → `public=false`, `file_size_limit = 5 MiB`, `allowed_mime_types = [image/jpeg, image/png, image/webp]`, policies filtran por `storage.foldername(name)[1] = org_id` y rol de miembro.
- `price_imports` → `public=false`, `file_size_limit = 100 MiB`, `allowed_mime_types = [text/csv]`, policies exigen que `name` matchee el regex `^<org-uuid>/<batch-uuid>/*.csv$` **y** que el que sube sea `owner/admin/editor` de esa org. Policies `price_imports_immutable_update` y `_delete` impiden mutar o borrar objetos de ese bucket.

### 17. Devolver solo datos necesarios — **Parcial** · Riesgo **Bajo**

- 47 ocurrencias de `.select('*')` en 20 archivos de `services/` (ej. `services/masterTasksSupabaseService.ts` tiene 10). Para tablas grandes expone columnas innecesarias, y si en el futuro se agrega una columna sensible, se filtra sin darse cuenta.
- RPCs públicas no devuelven emails cruzados ni datos de otras cuentas (verificado el patrón: todas filtran por `is_org_member()` o `is_master_admin()`).
- **Errores crudos**: varios `catch { throw err }` o `res.status(400).json({ error: err.message })` en Edge Functions (`billing-create-checkout/index.ts:125`). Para endpoints de usuario está OK (mensaje corto), pero para 500s podría revelar internals.

### 18. Security headers — **Falta** · Riesgo **Alto**

Verificado con `curl -sI https://obraflow.net` (2026-12-12):

```
HTTP/1.1 200 OK
Strict-Transport-Security: max-age=63072000     ← OK (HSTS 2 años)
Access-Control-Allow-Origin: *                  ← CORS abierto en el HTML estático (menor)
```

**Falta**:
- `Content-Security-Policy` (la más importante — mitiga el XSS de §9).
- `X-Frame-Options` / `frame-ancestors` (clickjacking).
- `Referrer-Policy` (`strict-origin-when-cross-origin`).
- `Permissions-Policy`.
- `X-Content-Type-Options: nosniff`.

`vercel.json` no tiene bloque `headers`.

**CSP propuesta** (compatible con Supabase + Gemini vía función server + fuentes):

```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob: https://*.supabase.co;
font-src 'self' data:;
connect-src 'self' https://gbewodztwewgrhsoavmg.supabase.co wss://gbewodztwewgrhsoavmg.supabase.co;
frame-ancestors 'none';
base-uri 'self';
form-action 'self';
upgrade-insecure-requests;
```

(Tailwind inline implica `style-src 'unsafe-inline'`. Si en el futuro se adopta Tailwind compilado, se puede sacar.)

### 19. Forzar HTTPS — **Resuelto** · Riesgo **Bajo**

- Vercel fuerza HTTPS por defecto. HSTS ya está activo (ver §18).
- `vercel.json:5-17` redirige `www.obraflow.net` → `obraflow.net` con `permanent: true` sobre HTTPS.
- Grep de `http://` hardcodeado: solo aparece en configs (`supabase/config.toml:160` → site_url local) y comentarios. No en código productivo.
- **Supabase Auth Site URL / Redirect URLs**: no se pueden ver desde esta sesión (requiere dashboard). Pendiente de verificar con Gonzalo que no tengan `http://`, `localhost` ni `*`.

### 20. Escanear dependencias — **Parcial** · Riesgo **Alto**

`npm audit` (2026-12-12): **23 vulnerabilidades (2 críticas, 10 altas, 9 moderadas, 2 bajas)**. Con `--omit=dev`: 12 (2 críticas, 4 altas, 6 moderadas).

**Críticas / altas en producción**:
- `cross-spawn` — critical — command / argument injection en Windows.
- `protobufjs` — critical — code injection vía defaults en bytes fields.
- `xlsx` — **high — Prototype Pollution + ReDoS, sin fix disponible**. Es el riesgo más alto porque está importado en `src/features/reports/exportXlsx.ts` y procesa datos del usuario. Reemplazo recomendado: `exceljs`.
- `ws` — high — memory exhaustion + uninitialized memory disclosure (transitiva).
- `brace-expansion`, `@xmldom/xmldom` — high (transitivas).

**Dependency scanning en CI**: no hay. No hay `.github/dependabot.yml` ni `renovate.json`. `.github/workflows/ci.yml` corre typecheck/test/build/rls pero **no `npm audit`**.

**Lockfile**: `package-lock.json` está commiteado. ✓

### Extra A · Backups — **No verificable**

Supabase pro o superior ofrece PITR (7 días) + backups diarios. No es consultable desde el MCP (`list_projects` solo devuelve metadata básica). **Pedir a Gonzalo** capturas del panel Supabase → Settings → Database → Backups (plan actual, retención) y confirmar si alguna vez se probó una restauración.

### Extra B · Migraciones ↔ producción — **Falta (drift)**

- Migraciones en prod (`list_migrations` del MCP): 32 entradas, desde `20261026031101_secure_master_materials_revoke_anon_access` hasta `20261205100100_admin_panel_rpc`.
- Migraciones en el repo (`supabase/migrations/*.sql`): 13 archivos post-baseline (20261101–20261103). El baseline (`20261101000000_baseline_produccion.sql`) incorpora todo lo previo.
- **Drift**: las migraciones `20261205100000_profiles_system_role_guard` y `20261205100100_admin_panel_rpc` **corren en prod pero no están en `main`**. Viven en las ramas `fix/profiles-system-role` y `feat/admin-panel-f1`.

Ver U2.

### Extra C · CORS Edge Functions — **Parcial** · Riesgo **Bajo**

`supabase/functions/_shared/cors.ts`:

```ts
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
```

- `*` está OK para `billing-webhook` (lo llama Stripe, firma verificada).
- Para `billing-create-checkout` y `billing-create-portal` ya se chequea el JWT, con lo cual el riesgo real es bajo. Buena práctica igual: restringir a `https://obraflow.net`.

### Extra D · Logs — **Resuelto** · Riesgo **Bajo**

- `grep console\.(log|error|warn).*(email|token|password)` en src/: 0 matches.
- Edge Functions: 5 `console.*` en total (`billing-webhook`, `billing-create-checkout`, `billing-create-portal`). Logean mensajes de error con `err.message` — sin tokens ni cuerpos de request.

---

## 3. Top 5 para arreglar primero

Ordenado por riesgo y luego por esfuerzo (primero lo barato con mayor impacto).

### Top 1 · Rotar la service_role key y limpiar el historial

- Riesgo: **Alto** (bypass total de RLS, acceso a todos los datos de todas las empresas).
- Esfuerzo: **M**.

**Prompt borrador (acción humana, no para agente)**:

```
Rama: ops/rotar-service-role-key (no toca código, es una checklist operativa).
1. Supabase → Project Obra Flow → Settings → API → Reset service_role key.
2. Actualizar en Vercel (todos los entornos: Production, Preview, Development):
   SUPABASE_SERVICE_ROLE_KEY = <nueva>.
3. Supabase → Edge Functions → Secrets:
   SUPABASE_SERVICE_ROLE_KEY = <nueva>.
4. Si hay CI (GitHub Actions) que use SERVICE_ROLE, actualizar el secret.
5. Opcional: reescribir historial de git para remover el JWT viejo
   (git filter-repo --invert-paths --path supabase/seeds/seed-demo-dataset.ts
    en los commits 8cd24ab..1a453c5, o usar BFG). Avisar al equipo y force-push.
6. Verificar que el JWT viejo ya no autentica: curl contra el endpoint REST con la key vieja debe dar 401.
Tests de aceptación:
- La app sigue funcionando (login OK, dashboard carga).
- Edge Functions `billing-*` siguen respondiendo 200 con la nueva key.
- La job de CI `rls` sigue pasando.
```

### Top 2 · Agregar security headers en `vercel.json`

- Riesgo: **Alto** (sin CSP, cualquier XSS de §9 se explota sin frenos; sin X-Frame-Options, clickjacking).
- Esfuerzo: **S**.

**Prompt borrador**:

```
Rama: feat/security-headers
Archivos a tocar: vercel.json (único).
Agregar sección "headers" con:
- Content-Security-Policy (la propuesta en §18).
- Strict-Transport-Security: max-age=63072000; includeSubDomains; preload.
- X-Content-Type-Options: nosniff.
- Referrer-Policy: strict-origin-when-cross-origin.
- Permissions-Policy: camera=(), microphone=(), geolocation=().
- X-Frame-Options: DENY (redundante con frame-ancestors pero compatible con navegadores viejos).
Tests de aceptación (manuales, con dev server o preview):
- curl -I al preview URL devuelve todos los headers.
- La app sigue cargando (Supabase REST + Realtime + fonts no rompen por CSP).
- Reports → exportar PDF (vía printDocument) sigue funcionando.
- La página de calc Chandías sigue funcionando (new Function necesita 'unsafe-eval' en script-src — probar sin él primero, si rompe agregar solo para esa ruta).
No aplicar en producción sin preview manual.
```

### Top 3 · Mergear fix/profiles-system-role y feat/admin-panel-f1 a main

- Riesgo: **Alto** (si no, cualquier re-provisión de Supabase desde el repo arranca sin la protección de system_role).
- Esfuerzo: **S**.

**Prompt borrador**:

```
Rama: chore/sync-prod-migrations-con-main
1. Confirmar que fix/profiles-system-role (PR, si existe) está al día con main y pasa CI.
2. Mergearla.
3. Lo mismo con feat/admin-panel-f1.
4. Correr localmente supabase/tests/rls/run.sh y dejar el reporte.
5. Hacer un supabase db reset local y confirmar que la protección de system_role queda activa:
   - UPDATE public.profiles SET system_role='master_admin' WHERE id = auth.uid()
     con rol authenticated debe fallar con 42501.
Tests de aceptación:
- La job rls de CI sigue verde.
- supabase migration list local coincide con el output del MCP en producción.
```

### Top 4 · Reemplazar `xlsx` por `exceljs` y neutralizar formula injection

- Riesgo: **Alto** (prototype pollution + ReDoS sin fix upstream; además hoy el export no sanea `=/-/+/@`).
- Esfuerzo: **M**.

**Prompt borrador**:

```
Rama: fix/xlsx-exceljs
Archivos a tocar: src/features/reports/exportXlsx.ts (el único que usa xlsx para exportar).
1. Reemplazar xlsx-js-style / xlsx por exceljs (mantenida, sin CVEs abiertos).
2. Antes de escribir cada celda string, aplicar: s => /^[=+\-@]/.test(s) ? `'${s}` : s.
3. Correr npm uninstall xlsx xlsx-js-style; npm install exceljs; npm audit.
Tests de aceptación:
- npm audit --omit=dev no reporta xlsx.
- Export de reportes (Reports → Mano de Obra / Materiales / Herramientas) sigue produciendo un .xlsx que abre en Excel y Google Sheets con los mismos datos y estilos aproximados.
- Un rubro que se llame "=1+1" se exporta como texto, no como fórmula.
```

### Top 5 · Habilitar Turnstile + endurecer password policy + rate limit a Gemini

- Riesgo: **Alto** (combinación de bots + Gemini sin tope = gasto no controlado).
- Esfuerzo: **S**.

**Prompt borrador**:

```
Rama: feat/captcha-password-ratelimit
Acciones manuales en Supabase dashboard (Gonzalo):
- Auth → Settings → Minimum password length = 10.
- Auth → Settings → Password requirements = lower_upper_letters_digits (mínimo).
- Auth → Settings → Leaked password protection = ON.
- Auth → Captcha → Provider = turnstile, Secret key = (crear en Cloudflare).

Archivos a tocar en el repo (para que el front mande el captcha-token):
- components/LoginForm.tsx / RegisterForm.tsx: montar <Turnstile /> y pasar options: { captchaToken } en signInWithPassword / signUp.
- supabase/config.toml: dejar documentado el bloque [auth.captcha] para dev/local.

Para Gemini (api/market-prices.ts):
- Antes de llamar a GoogleGenAI, insertar una fila en una tabla nueva ai_usage (org_id, user_id, created_at).
- Antes de la llamada, contar llamadas de la org en las últimas 24h. Si > N (ej. 50 para trial, 500 para plan Pro), devolver 429.
- Migración: create table ai_usage (id uuid pk, org_id uuid, user_id uuid, created_at timestamptz default now()) con RLS que limite SELECT al propio org_id.
Tests de aceptación:
- No se puede registrar sin pasar Turnstile.
- Después de X llamadas a /api/market-prices dentro de 24h, la API responde 429.
- Google AI Studio tiene un budget cap seteado.
```

---

## 4. Pendientes que necesitan a Gonzalo

1. **Rotación de la service_role key** (U1 / Top 1) — Gonzalo tiene que entrar al panel de Supabase.
2. **Confirmación de email obligatoria** — verificar en Supabase → Auth → Providers → Email → "Confirm email" en Prod. Hoy en el `config.toml` local está en `false`.
3. **Leaked password protection** — toggle en el panel de Supabase.
4. **Supabase Auth Site URL / Redirect URLs** — confirmar que en Prod no tengan `http://`, `localhost` ni `*`.
5. **Ley 25.326** — declarar la base "Usuarios de Obraflow" ante la ANPDP (email, nombre, dirección de obra).
6. **Google AI Studio / Cloud Billing** — setear un budget cap y alertas en la API Key de Gemini.
7. **Turnstile (Cloudflare)** — crear sitio y secret key, pasarlos a Supabase y a Vercel.
8. **Repo anterior** `github.com/estudiotecnicobc-droid/Gestion-de-Obras` — correr gitleaks ahí también. Es inaccesible desde esta sesión.
9. **Vercel** — eventualmente, considerar dependabot o renovate en el repo (`.github/dependabot.yml`), que no requiere plan pago.
10. **Backups** — confirmar plan (Pro mínimo para PITR) y hacer una restore drill en staging.

---

## Apéndice · Consultas SQL usadas (solo lectura)

Todas se corrieron con el MCP de Supabase contra `gbewodztwewgrhsoavmg`, sin DDL ni DML.

```sql
-- Tablas sin RLS
select n.nspname, c.relname, c.relrowsecurity
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','storage') and c.relkind in ('r','p') and not c.relrowsecurity;

-- Tablas con RLS pero sin policies
with t as (…), p as (…) select … where t.rls and coalesce(p.pol_count,0)=0;

-- Policies qual=true o abiertas a anon
select * from pg_policies where schemaname='public' and (qual~*'^\s*true\s*$' or 'anon'=any(roles));

-- SECURITY DEFINER sin search_path
select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.prosecdef and
      (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) c where c ilike 'search_path=%'));

-- Column privileges sensibles
select * from information_schema.column_privileges
where table_schema='public' and grantee in ('authenticated','anon')
  and privilege_type in ('UPDATE','INSERT');

-- RPCs accesibles para anon
select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and has_function_privilege('anon', p.oid, 'EXECUTE');

-- Triggers en profiles
select tgname from pg_trigger where tgrelid='public.profiles'::regclass and not tgisinternal;

-- Storage buckets + policies
select * from storage.buckets;
select * from pg_policies where schemaname='storage';
```
