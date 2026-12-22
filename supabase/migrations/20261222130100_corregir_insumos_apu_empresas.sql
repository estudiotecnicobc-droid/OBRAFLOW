-- =============================================================================
-- Copias de empresas de los tres APU con un insumo que no corresponde
--
-- clone_master_task_to_org devuelve la copia que la empresa ya tiene, así que la corrección del
-- catálogo general (20261222130000) no les llega. Esta migración corrige solo las copias que
-- nadie modificó: mismos nombre, unidad, rendimiento, insumos y cantidades que el original, sin
-- composición editada (master_task_*) y con el insumo equivocado al precio de origen.
--
-- Requiere 20261222130000. Idempotente. No toca presupuestos ni borra insumos de la empresa.
-- Reversión: supabase/rollback/20261222130100_revertir_insumos_apu_empresas.sql
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _of_fix_org ON COMMIT DROP AS
SELECT t.id AS task_id, y.id AS yield_id, t.organization_id AS org_id, bad.catalog_id, good.code, good.name, good.unit, good.base_cost, good.pricing_notes
  FROM (VALUES ('OF-ABE-004', 'OF-M-PPL', 'OF-M-PPM'), ('OF-CUB-016', 'OF-M-CAN', 'OF-M-CNL'), ('OF-ELE-107', 'OF-M-CPA', 'OF-M-CPE')) f(task_code, wrong_code, code)
  JOIN public.catalogs c ON c.name = 'Catálogo ObraFlow' AND c.organization_id IS NULL
  JOIN public.master_tasks g ON g.organization_id IS NULL AND g.code = f.task_code
  JOIN public.resources good ON good.catalog_id = c.id AND good.code = f.code AND good.is_active
  JOIN public.resources orig ON orig.catalog_id = c.id AND orig.code = f.wrong_code
  JOIN public.master_tasks t ON t.organization_id IS NOT NULL AND t.code = g.code
   AND t.name = g.name AND t.unit = g.unit AND t.daily_yield = g.daily_yield AND t.fixed_cost = g.fixed_cost
  JOIN public.catalog_task_yields y ON y.master_task_id = t.id
  JOIN public.resources bad ON bad.id = y.resource_id AND bad.organization_id = t.organization_id
   AND bad.code = f.wrong_code AND bad.name = orig.name AND bad.base_cost = orig.base_cost
 WHERE NOT EXISTS (SELECT 1 FROM public.master_task_materials m WHERE m.master_task_id = t.id)
   AND NOT EXISTS (SELECT 1 FROM public.master_task_labor m WHERE m.master_task_id = t.id)
   AND NOT EXISTS (SELECT 1 FROM public.master_task_equipment m WHERE m.master_task_id = t.id)
   AND (SELECT array_agg(CASE WHEN r.code = f.wrong_code THEN f.code ELSE r.code END || '=' || trim_scale(cy.quantity)
                         ORDER BY CASE WHEN r.code = f.wrong_code THEN f.code ELSE r.code END || '=' || trim_scale(cy.quantity))
          FROM public.catalog_task_yields cy JOIN public.resources r ON r.id = cy.resource_id WHERE cy.master_task_id = t.id)
     = (SELECT array_agg(r.code || '=' || trim_scale(cy.quantity) ORDER BY r.code || '=' || trim_scale(cy.quantity))
          FROM public.catalog_task_yields cy JOIN public.resources r ON r.id = cy.resource_id WHERE cy.master_task_id = g.id);

-- Al volver a aplicarla después de una reversión, los insumos existen pero quedaron inactivos.
UPDATE public.resources r SET is_active = true
  FROM _of_fix_org f WHERE r.organization_id = f.org_id AND r.code = f.code AND NOT r.is_active;
INSERT INTO public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, pricing_notes, commercial_unit, conversion_factor, is_active)
SELECT DISTINCT f.catalog_id, f.org_id, f.code, f.name, f.unit, 'MATERIAL', f.base_cost, f.pricing_notes, f.unit, 1, true
  FROM _of_fix_org f
 WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.organization_id = f.org_id AND r.code = f.code);

UPDATE public.catalog_task_yields y SET resource_id = r.id
  FROM _of_fix_org f JOIN public.resources r ON r.organization_id = f.org_id AND r.code = f.code
 WHERE y.id = f.yield_id;

COMMIT;
