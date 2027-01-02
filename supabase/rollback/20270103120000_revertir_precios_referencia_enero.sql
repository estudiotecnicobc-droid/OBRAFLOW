-- Vuelve a los cuatro precios generales anteriores a 20270103120000_precios_referencia_enero.sql.
BEGIN;

UPDATE public.resources r
   SET base_cost = f.viejo, pricing_notes = 'appmaestro.com.ar, mediana minorista con IVA, octubre 2026'
  FROM (VALUES ('OF-M-PY', 12844, 7800), ('OF-M-LXE', 18893, 9800), ('OF-M-IMP', 16047, 6100), ('OF-M-PAS', 12800, 4300)) AS f(code, viejo, nuevo)
 WHERE r.organization_id IS NULL AND r.code = f.code AND r.base_cost = f.nuevo;

DELETE FROM supabase_migrations.schema_migrations WHERE version = '20270103120000';

COMMIT;
