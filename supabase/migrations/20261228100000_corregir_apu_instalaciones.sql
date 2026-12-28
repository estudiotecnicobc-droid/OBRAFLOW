-- =============================================================================
-- Catálogo ObraFlow: cantidades e insumos de APU de instalaciones (organization_id IS NULL)
--
-- 1. Cable: las bocas y líneas llevaban menos cable que tres conductores (fase, neutro o retorno,
--    y tierra) por metro de caño. Pasa a 3 x metros de caño.
-- 2. Desagüe de pileta de cocina: caño de 63 en lugar de 50 (guía sanitaria nacional: 0,060 m).
-- 3. Gas por termofusión: accesorios de termofusión en lugar de epoxi.
-- 4. Tablero seccional: el texto aclara para cuántos circuitos alcanza.
--
-- Solo cambia un renglón si conserva el insumo y la cantidad de origen. Idempotente.
-- No toca APU de empresas ni presupuestos.
-- Reversión: supabase/rollback/20261228100000_revertir_apu_instalaciones.sql
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _of_aj (task_code text, old_code text, old_qty numeric, new_code text, new_qty numeric) ON COMMIT DROP;
INSERT INTO _of_aj VALUES
  ('OF-ELE-003', 'OF-M-C25', 50, 'OF-M-C25', 54),
  ('OF-ELE-005', 'OF-M-C25', 14, 'OF-M-C25', 18),
  ('OF-ELE-006', 'OF-M-C15', 16, 'OF-M-C15', 21),
  ('OF-ELE-007', 'OF-M-C25', 14, 'OF-M-C25', 18),
  ('OF-ELE-008', 'OF-M-C25', 14, 'OF-M-C25', 18),
  ('OF-ELE-009', 'OF-M-C40', 30, 'OF-M-C40', 36),
  ('OF-ELE-010', 'OF-M-C40', 30, 'OF-M-C40', 36),
  ('OF-SAN-004', 'OF-M-P50', 1.05, 'OF-M-P63', 1.05),
  ('OF-SAN-202', 'OF-M-P50', 3.15, 'OF-M-P63', 3.15),
  ('OF-GAS-105', 'OF-M-AGA', 0.4, 'OF-M-AGT', 0.4);

DO $$
DECLARE
  v_cat uuid;
BEGIN
  SELECT id INTO v_cat FROM public.catalogs WHERE name = 'Catálogo ObraFlow' AND organization_id IS NULL LIMIT 1;
  IF v_cat IS NULL THEN
    RAISE NOTICE 'APU de instalaciones: no existe el Catálogo ObraFlow en esta base; no se corrige nada.';
    RETURN;
  END IF;

  UPDATE public.resources SET is_active = true WHERE catalog_id = v_cat AND code = 'OF-M-AGT';
  INSERT INTO public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, pricing_notes, commercial_unit, conversion_factor, is_active)
  SELECT v_cat, NULL, 'OF-M-AGT', 'Accesorios de gas por termofusión', 'u', 'MATERIAL', 3700,
         'Diciembre 2026: Easy, codo 90° de 20 mm Sigas Thermofusion, $ 3.700 de lista', 'u', 1, true
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.code = 'OF-M-AGT');

  UPDATE public.catalog_task_yields y SET resource_id = good.id, quantity = a.new_qty
    FROM _of_aj a
    JOIN public.resources good ON good.catalog_id = v_cat AND good.code = a.new_code AND good.is_active
    JOIN public.resources old  ON old.catalog_id = v_cat AND old.code = a.old_code
    JOIN public.master_tasks t ON t.organization_id IS NULL AND t.code = a.task_code
   WHERE y.master_task_id = t.id AND y.resource_id = old.id AND y.quantity = a.old_qty;
END $$;

UPDATE public.master_tasks t SET description = 'Caño de desagüe de 63 mm desde la pileta hasta la boca de acceso o la cámara.', specifications = 'PVC 63 hasta la boca de acceso o cámara'
 WHERE t.organization_id IS NULL AND t.code = 'OF-SAN-004' AND t.description = 'Caño de desagüe desde la pileta hasta la cámara o pileta de patio.' AND t.specifications = 'PVC 40/50 hasta la pileta de patio o cámara';
UPDATE public.master_tasks t SET description = 'Tablero nuevo con un disyuntor y dos térmicas, para un sector de hasta dos circuitos.', specifications = 'Plantas altas o sectores. Hasta dos circuitos'
 WHERE t.organization_id IS NULL AND t.code = 'OF-ELE-004' AND t.description = 'Tablero nuevo con térmicas y disyuntor para el sector.' AND t.specifications = 'Plantas altas o sectores';

COMMIT;
