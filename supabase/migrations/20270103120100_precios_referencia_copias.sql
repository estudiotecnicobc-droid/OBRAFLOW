-- =============================================================================
-- Copias de empresas (resources con organization_id) de los cuatro insumos corregidos en
-- 20270103120000_precios_referencia_enero.sql. Solo las que nadie editó: conservan el valor anterior.
-- No toca `materials` ni `master_materials`: los presupuestos cargados no cambian.
-- Aprobado por Gonzalo el 1-ene-2027. Reversión: supabase/rollback/20270103120100_revertir_precios_referencia_copias.sql
-- =============================================================================

BEGIN;

UPDATE public.resources r
   SET base_cost = f.nuevo
  FROM (VALUES ('OF-M-PY', 12844, 7800), ('OF-M-LXE', 18893, 9800), ('OF-M-IMP', 16047, 6100), ('OF-M-PAS', 12800, 4300)) AS f(code, viejo, nuevo)
 WHERE r.organization_id IS NOT NULL AND r.code = f.code AND r.base_cost = f.viejo;

COMMIT;
