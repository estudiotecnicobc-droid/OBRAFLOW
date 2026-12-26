-- =============================================================================
-- Catálogo ObraFlow: tres tareas que piden los detalles constructivos (organization_id IS NULL)
--
-- Usan solo insumos que ya estaban en el catálogo.
-- source_metadata.rendimiento: «derivado» = sale de APU que ya estaban en el catálogo;
-- «estimado» = criterio de ObraFlow, a validar en obra.
--
-- Idempotente. No toca APU de empresas ni presupuestos.
-- Reversión: supabase/rollback/20261226120000_revertir_catalogo_detalles_constructivos.sql
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _of_tasks (code text, name text, unit text, category text, description text, specifications text, daily_yield numeric, basis text) ON COMMIT DROP;
INSERT INTO _of_tasks VALUES
  ('OF-TAB-201', 'Revestimiento autoportante de placa de yeso con lana de vidrio', 'm²', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS',
   'Placa de yeso sobre estructura propia de 35 mm, separada 2 cm del muro, con lana de vidrio de 50 mm. El masillado y la barrera de vapor van aparte.',
   'Montantes cada 0,40 m; fijarlos al muro según la altura y la tabla del fabricante. No sumar «Aislación de lana de vidrio»: ya está incluida.', 15, 'estimado'),
  ('OF-CAR-204', 'Mortero hidrófugo bajo carpeta', 'm²', '10 CARPETAS',
   'Capa de 1,5 cm de cemento y arena con hidrófugo sobre el contrapiso, unida al cajón hidrófugo del muro.',
   'Cemento y arena 1 : 3 con hidrófugo. Va antes de la carpeta de nivelación.', 30, 'estimado'),
  ('OF-CUB-213', 'Barrera de vapor en techos', 'm²', '16 CUBIERTAS',
   'Film de polietileno de 200 micrones con juntas encintadas, del lado interior de la aislación térmica, sobre losa o machimbre.',
   'Considera 15 % de solapes.', 112.5, 'derivado');

CREATE TEMP TABLE _of_yields (task_code text, res_code text, qty numeric) ON COMMIT DROP;
INSERT INTO _of_yields VALUES
  ('OF-TAB-201', 'OF-M-M35', 2.6), ('OF-TAB-201', 'OF-M-S35', 0.9), ('OF-TAB-201', 'OF-M-PY', 1.05), ('OF-TAB-201', 'OF-M-LV', 1.05), ('OF-TAB-201', 'OF-M-T1', 4), ('OF-TAB-201', 'OF-M-T2', 15), ('OF-TAB-201', 'OF-M-FIJ', 2.5), ('OF-TAB-201', 'OF-GR-DUR', 1), ('OF-TAB-201', 'OF-GR-AYU', 1),
  ('OF-CAR-204', 'OF-M-CEM', 6), ('OF-CAR-204', 'OF-M-ARG', 0.0165), ('OF-CAR-204', 'OF-M-HID', 0.6), ('OF-CAR-204', 'OF-MO-OF', 1), ('OF-CAR-204', 'OF-MO-AY', 0.7),
  ('OF-CUB-213', 'OF-M-POL', 1.15), ('OF-CUB-213', 'OF-M-CIP', 0.02), ('OF-CUB-213', 'OF-MO-AY', 1);

DO $$
DECLARE
  v_cat  uuid;
  t      record;
  v_id   uuid;
  v_miss text;
BEGIN
  SELECT id INTO v_cat FROM public.catalogs WHERE name = 'Catálogo ObraFlow' AND organization_id IS NULL LIMIT 1;
  IF v_cat IS NULL THEN
    RAISE NOTICE 'Detalles constructivos: no existe el Catálogo ObraFlow en esta base; no se carga nada.';
    RETURN;
  END IF;

  SELECT string_agg(DISTINCT y.res_code, ', ') INTO v_miss FROM _of_yields y
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.code = y.res_code);
  IF v_miss IS NOT NULL THEN
    RAISE EXCEPTION 'Detalles constructivos: faltan recursos en el Catálogo ObraFlow: %', v_miss;
  END IF;

  FOR t IN SELECT * FROM _of_tasks LOOP
    SELECT id INTO v_id FROM public.master_tasks
     WHERE organization_id IS NULL AND code = t.code
     ORDER BY is_active DESC, created_at LIMIT 1;
    IF v_id IS NULL THEN
      INSERT INTO public.master_tasks (organization_id, code, name, unit, category, description, specifications,
                                       daily_yield, fixed_cost, tags, source_metadata, is_active)
      VALUES (NULL, t.code, t.name, t.unit, t.category, t.description, t.specifications, t.daily_yield, 0,
              '["base-maestra","detalles"]'::jsonb,
              jsonb_build_object('source', 'catalogo-obraflow', 'version', '2026-12-detalles', 'rendimiento', t.basis), true)
      RETURNING id INTO v_id;
    ELSE
      UPDATE public.master_tasks SET
        name = t.name, unit = t.unit, category = t.category, description = t.description,
        specifications = t.specifications, daily_yield = t.daily_yield, is_active = true, updated_at = now()
      WHERE id = v_id;
    END IF;
    DELETE FROM public.catalog_task_yields WHERE master_task_id = v_id;
    INSERT INTO public.catalog_task_yields (master_task_id, resource_id, quantity)
    SELECT v_id, r.id, y.qty FROM _of_yields y
      JOIN public.resources r ON r.catalog_id = v_cat AND r.code = y.res_code
     WHERE y.task_code = t.code;
  END LOOP;
END $$;

COMMIT;
