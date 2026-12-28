-- =============================================================================
-- Copias de empresas de los APU de instalaciones corregidos en 20261228100000
--
-- Corrige solo las copias que nadie modificó: mismos nombre, unidad, rendimiento, insumos y
-- cantidades que el original, sin composición editada (master_task_*). Cuando cambia el insumo,
-- además el anterior tiene que estar al precio de origen. Los precios de la empresa no se tocan.
--
-- Requiere 20261228100000. Idempotente. No toca presupuestos ni borra insumos de la empresa.
-- Reversión: supabase/rollback/20261228100100_revertir_apu_instalaciones_empresas.sql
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

CREATE TEMP TABLE _of_aj_org ON COMMIT DROP AS
SELECT t.id AS task_id, y.id AS yield_id, t.organization_id AS org_id, old.catalog_id, a.new_qty,
       good.code, good.name, good.unit, good.base_cost, good.pricing_notes
  FROM _of_aj a
  JOIN public.catalogs c ON c.name = 'Catálogo ObraFlow' AND c.organization_id IS NULL
  JOIN public.master_tasks g ON g.organization_id IS NULL AND g.code = a.task_code
  JOIN public.resources good ON good.catalog_id = c.id AND good.code = a.new_code AND good.is_active
  JOIN public.resources orig ON orig.catalog_id = c.id AND orig.code = a.old_code
  JOIN public.master_tasks t ON t.organization_id IS NOT NULL AND t.code = g.code
   AND t.name = g.name AND t.unit = g.unit AND t.daily_yield = g.daily_yield AND t.fixed_cost = g.fixed_cost
  JOIN public.catalog_task_yields y ON y.master_task_id = t.id AND y.quantity = a.old_qty
  JOIN public.resources old ON old.id = y.resource_id AND old.organization_id = t.organization_id AND old.code = a.old_code
   AND (a.old_code = a.new_code OR (old.name = orig.name AND old.base_cost = orig.base_cost))
 WHERE NOT EXISTS (SELECT 1 FROM public.master_task_materials m WHERE m.master_task_id = t.id)
   AND NOT EXISTS (SELECT 1 FROM public.master_task_labor m WHERE m.master_task_id = t.id)
   AND NOT EXISTS (SELECT 1 FROM public.master_task_equipment m WHERE m.master_task_id = t.id)
   AND (SELECT array_agg(x.k ORDER BY x.k) FROM (
          SELECT CASE WHEN r.code = a.old_code AND cy.quantity = a.old_qty THEN a.new_code || '=' || trim_scale(a.new_qty) ELSE r.code || '=' || trim_scale(cy.quantity) END AS k
            FROM public.catalog_task_yields cy JOIN public.resources r ON r.id = cy.resource_id WHERE cy.master_task_id = t.id) x)
     = (SELECT array_agg(x.k ORDER BY x.k) FROM (
          SELECT r.code || '=' || trim_scale(cy.quantity) AS k
            FROM public.catalog_task_yields cy JOIN public.resources r ON r.id = cy.resource_id WHERE cy.master_task_id = g.id) x);

UPDATE public.resources r SET is_active = true
  FROM _of_aj_org f WHERE r.organization_id = f.org_id AND r.code = f.code AND NOT r.is_active;
INSERT INTO public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, pricing_notes, commercial_unit, conversion_factor, is_active)
SELECT DISTINCT f.catalog_id, f.org_id, f.code, f.name, f.unit, 'MATERIAL', f.base_cost, f.pricing_notes, f.unit, 1, true
  FROM _of_aj_org f
 WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.organization_id = f.org_id AND r.code = f.code);

UPDATE public.catalog_task_yields y SET resource_id = r.id, quantity = f.new_qty
  FROM _of_aj_org f JOIN public.resources r ON r.organization_id = f.org_id AND r.code = f.code
 WHERE y.id = f.yield_id;

UPDATE public.master_tasks t SET description = 'Caño de desagüe de 63 mm desde la pileta hasta la boca de acceso o la cámara.', specifications = 'PVC 63 hasta la boca de acceso o cámara'
 WHERE t.id IN (SELECT task_id FROM _of_aj_org) AND t.code = 'OF-SAN-004' AND t.description = 'Caño de desagüe desde la pileta hasta la cámara o pileta de patio.' AND t.specifications = 'PVC 40/50 hasta la pileta de patio o cámara';

COMMIT;
