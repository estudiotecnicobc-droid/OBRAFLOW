-- Devuelve el precio anterior a las copias que existían al aplicar 20270103120100 (59 en producción).
BEGIN;

UPDATE public.resources r
   SET base_cost = f.viejo
  FROM (VALUES ('OF-M-PY', 12844, 7800), ('OF-M-LXE', 18893, 9800), ('OF-M-IMP', 16047, 6100), ('OF-M-PAS', 12800, 4300)) AS f(code, viejo, nuevo)
 WHERE r.organization_id IS NOT NULL AND r.code = f.code AND r.base_cost = f.nuevo
   AND r.created_at <= '2027-01-01 12:44:35+00';

DELETE FROM supabase_migrations.schema_migrations WHERE version = '20270103120100';

COMMIT;
