-- =============================================================================
-- Catálogo ObraFlow: tres APU con un insumo que no corresponde (organization_id IS NULL)
--
-- La carga inicial del catálogo usó dos veces el mismo código de insumo y el segundo pisó al
-- primero: OF-M-PPL (puerta placa → pintura para piletas) y OF-M-CAN (canaleta → canilla).
-- OF-ELE-107 apuntaba por error a OF-M-CPA (césped en panes).
--
-- Crea los tres insumos con código propio y los pone en su APU, con la misma cantidad.
-- Idempotente. No toca APU de empresas ni presupuestos.
-- Reversión: supabase/rollback/20261222130000_revertir_insumos_apu.sql
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _of_fix (task_code text, wrong_code text, code text, name text, unit text, cost numeric, notes text) ON COMMIT DROP;
INSERT INTO _of_fix VALUES
  ('OF-ABE-004', 'OF-M-PPL', 'OF-M-PPM', 'Puerta placa con marco 80 cm', 'u', 216200,
   'Mercado Libre Argentina, consultado en diciembre de 2026: cedro 80 x 200 con marco de chapa, $ 216.200 (en pino, $ 192.827)'),
  ('OF-CUB-016', 'OF-M-CAN', 'OF-M-CNL', 'Canaleta de chapa galvanizada', 'ml', 9400,
   'Mercado Libre Argentina, consultado en diciembre de 2026: canaleta americana Ternium, $ 9.400 el metro (7 x 15 x 7, $ 7.000)'),
  ('OF-ELE-107', 'OF-M-CPA', 'OF-M-CPE', 'Caja de pase de embutir 10 x 10 cm con tapa', 'u', 5000,
   'Diciembre 2026: Easy, Genrod plástica 10 x 10 cm, $ 5.000');

DO $$
DECLARE
  v_cat uuid;
BEGIN
  SELECT id INTO v_cat FROM public.catalogs WHERE name = 'Catálogo ObraFlow' AND organization_id IS NULL LIMIT 1;
  IF v_cat IS NULL THEN
    RAISE NOTICE 'Insumos de APU: no existe el Catálogo ObraFlow en esta base; no se corrige nada.';
    RETURN;
  END IF;

  UPDATE public.resources r SET is_active = true
    FROM _of_fix f WHERE r.catalog_id = v_cat AND r.code = f.code;
  INSERT INTO public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, pricing_notes, commercial_unit, conversion_factor, is_active)
  SELECT v_cat, NULL, f.code, f.name, f.unit, 'MATERIAL', f.cost, f.notes, f.unit, 1, true
    FROM _of_fix f
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.code = f.code);

  UPDATE public.catalog_task_yields y SET resource_id = good.id
    FROM _of_fix f
    JOIN public.resources good ON good.catalog_id = v_cat AND good.code = f.code
    JOIN public.resources bad  ON bad.catalog_id = v_cat AND bad.code = f.wrong_code
    JOIN public.master_tasks t ON t.organization_id IS NULL AND t.code = f.task_code
   WHERE y.master_task_id = t.id AND y.resource_id = bad.id;
END $$;

COMMIT;
