-- Vuelve al precio general del zócalo anterior a 20270103120200_precio_zocalo_mdf.sql.
BEGIN;

UPDATE public.resources
   SET base_cost = 9939, pricing_notes = 'appmaestro.com.ar, mediana minorista con IVA, octubre 2026'
 WHERE organization_id IS NULL AND code = 'OF-M-ZOC' AND base_cost = 3650;

DELETE FROM supabase_migrations.schema_migrations WHERE version = '20270103120200';

COMMIT;
