-- =============================================================================
-- Presupuesto rápido: cantidad de referencia y ajustes del Catálogo ObraFlow (QA obra 2)
--
-- 1. budget_items.reference_quantity: cantidad que propuso el presupuesto rápido al agregar
--    el ítem. Salud del presupuesto la compara con la cantidad actual para avisar de un decimal
--    mal cargado (×10, ×100, ×1000) cuando el ítem no tiene planilla de medición.
-- 2. Rubro de dos APU del catálogo general (organization_id IS NULL):
--    · OF-AUX-002 «Limpieza final de obra» → 90 AUXILIARES (estaba en 35 OBRAS EXTERIORES).
--    · OF-GAS-004 «Rejillas de ventilación reglamentarias» → 25 INSTALACIÓN DE GAS.
--    No toca las copias que ya tienen las empresas.
-- 3. APU nuevo OF-VEN-106 «Conducto de campana de cocina» (ml), en 22 CONDUCTOS Y VENTILACIONES.
--
-- Idempotente. Si la base no tiene el Catálogo ObraFlow (bases de prueba), los puntos 2 y 3 no hacen nada.
-- =============================================================================

BEGIN;

ALTER TABLE public.budget_items ADD COLUMN IF NOT EXISTS reference_quantity numeric(14,4);
COMMENT ON COLUMN public.budget_items.reference_quantity IS
  'Cantidad que propuso el presupuesto rápido al agregar el ítem (referencia para detectar decimales mal cargados).';

UPDATE public.master_tasks SET category = '90 AUXILIARES', updated_at = now()
 WHERE organization_id IS NULL AND code = 'OF-AUX-002' AND category IS DISTINCT FROM '90 AUXILIARES';
UPDATE public.master_tasks SET category = '25 INSTALACIÓN DE GAS', updated_at = now()
 WHERE organization_id IS NULL AND code = 'OF-GAS-004' AND category IS DISTINCT FROM '25 INSTALACIÓN DE GAS';

DO $$
DECLARE
  v_cat uuid;
  v_id  uuid;
BEGIN
  SELECT id INTO v_cat FROM public.catalogs WHERE name = 'Catálogo ObraFlow' AND organization_id IS NULL LIMIT 1;
  IF v_cat IS NULL THEN
    RAISE NOTICE 'Sin Catálogo ObraFlow: no se agrega el conducto de campana';
    RETURN;
  END IF;

  SELECT id INTO v_id FROM public.master_tasks
   WHERE organization_id IS NULL AND code = 'OF-VEN-106'
   ORDER BY is_active DESC, created_at LIMIT 1;

  IF v_id IS NULL THEN
    INSERT INTO public.master_tasks (organization_id, code, name, unit, category, description, specifications,
                                     daily_yield, fixed_cost, tags, source_metadata, is_active)
    VALUES (NULL, 'OF-VEN-106', 'Conducto de campana de cocina', 'ml', '22 CONDUCTOS Y VENTILACIONES',
            'Conducto de chapa galvanizada de 15 cm desde la campana hasta el exterior, con uniones selladas y grampas. La campana y el sombrerete van aparte.',
            'Tramos horizontales con pendiente hacia el exterior', 12, 0,
            '["presupuesto-rapido","base-maestra"]'::jsonb,
            jsonb_build_object('source', 'catalogo-obraflow', 'version', '2026-12-cocina'), true)
    RETURNING id INTO v_id;
  ELSE
    UPDATE public.master_tasks SET
      name = 'Conducto de campana de cocina', unit = 'ml', category = '22 CONDUCTOS Y VENTILACIONES',
      description = 'Conducto de chapa galvanizada de 15 cm desde la campana hasta el exterior, con uniones selladas y grampas. La campana y el sombrerete van aparte.',
      specifications = 'Tramos horizontales con pendiente hacia el exterior', daily_yield = 12, is_active = true,
      tags = '["presupuesto-rapido","base-maestra"]'::jsonb,
      source_metadata = jsonb_build_object('source', 'catalogo-obraflow', 'version', '2026-12-cocina'),
      updated_at = now()
    WHERE id = v_id;
  END IF;

  -- Composición por ml: oficial y ayudante (rendimiento 12 ml/día), conducto con 5 % de desperdicio,
  -- fijaciones de grampas y sellador de uniones.
  DELETE FROM public.catalog_task_yields WHERE master_task_id = v_id;
  INSERT INTO public.catalog_task_yields (master_task_id, resource_id, quantity)
  SELECT v_id, r.id, y.qty
  FROM (VALUES ('OF-MO-OF', 1.0), ('OF-MO-AY', 1.0), ('OF-M-CHG', 1.05), ('OF-M-FIJ', 2.0), ('OF-M-SEL', 0.1))
       AS y(res_code, qty)
  JOIN public.resources r ON r.catalog_id = v_cat AND r.code = y.res_code;
END $$;

COMMIT;
