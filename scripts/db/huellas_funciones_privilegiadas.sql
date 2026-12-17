-- Solo lectura. Correr contra producción para comprobar que lo que prueba supabase/tests/funciones/
-- sigue siendo lo que está en producción (C-002).
--
-- 1) Huella de cada definición (sin \r): tiene que coincidir con la columna «esperada».
--    Si no coincide, alguien cambió la función: regenerar supabase/tests/funciones/00_definiciones_produccion.sql.
with esperadas(proname, huella) as (values
  ('apply_commercial_rules',       '395ba03792462dfe47907014fd291a3c'),
  ('clone_master_task_to_org',     '8095ab4d1ad8ef99c8b1cac4c576eb44'),
  ('get_org_entitlements',         '04d295a85705eb2b28d7d34b93028d88'),
  ('import_global_catalog_to_org', '07226912eb3e6a29a28a3311b7819174'))
select e.proname, e.huella as esperada, md5(replace(pg_get_functiondef(p.oid), E'\r', '')) as actual,
       e.huella = md5(replace(pg_get_functiondef(p.oid), E'\r', '')) as coincide
from esperadas e
left join pg_proc p on p.proname = e.proname and p.pronamespace = 'public'::regnamespace
order by 1;

-- 2) Inventario: funciones SECURITY DEFINER con parámetro de organización que authenticated o anon
--    pueden ejecutar y que no tienen prueba contra otra empresa. Tiene que dar 0 filas;
--    si aparece una nueva, sumarla a supabase/tests/funciones/ (o al harness que la cubra) y a esta lista.
select p.proname, pg_get_function_identity_arguments(p.oid) as args,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon
from pg_proc p
where p.pronamespace = 'public'::regnamespace and p.prosecdef
  and pg_get_function_identity_arguments(p.oid) ~* 'org'
  and (has_function_privilege('authenticated', p.oid, 'EXECUTE') or has_function_privilege('anon', p.oid, 'EXECUTE'))
  and p.proname not in (
    -- supabase/tests/funciones/10_cruce_empresas.sql
    'apply_commercial_rules', 'clone_master_task_to_org', 'import_global_catalog_to_org', 'get_org_entitlements',
    -- supabase/tests/precios/05_circuito.sql y 06_aprobacion_reintentos.sql
    'approve_supplier_mapping', 'enqueue_price_import', 'freeze_budget_prices',
    'invalidate_price_observation', 'publish_price_observations',
    -- alta de empresa: crea una organización nueva para quien llama (no recibe una ajena)
    'bootstrap_organization',
    -- ayudantes de RLS: solo devuelven si quien llama es miembro (true/false)
    'is_member_of_org', 'is_org_admin', 'is_org_member', 'is_org_member_with_role')
order by 1;
