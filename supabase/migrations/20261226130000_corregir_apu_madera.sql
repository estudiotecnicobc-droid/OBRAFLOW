-- =============================================================================
-- Catálogo ObraFlow: muro de wood frame (OF-EST-228) y entrepiso de madera (OF-EST-211) (organization_id IS NULL)
--
--   · Muro: la solera inferior pasa a pino impregnado y los anclajes de techo se cambian por anclaje químico y
--     conector de tracción, con las cantidades del muro de steel frame (OF-STF-101).
--   · Entrepiso: placa OSB de 18,3 mm en lugar de la placa genérica para techo, y sin luz de referencia.
--
-- El total de madera del muro no cambia: 4,28 ml seco + 0,42 ml impregnado = 4,70 ml/m². La solera sale de 1 ml cada
-- 2,60 m² de muro (muro de 2,60 m de alto) más 10 % de corte.
-- Requiere 20261221100000 y 20261222100000. Idempotente. No toca APU de empresas ni presupuestos.
-- Reversión: supabase/rollback/20261226130000_revertir_apu_madera.sql
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _of_madera (task_code text, res_code text, qty numeric) ON COMMIT DROP;
INSERT INTO _of_madera VALUES
  ('OF-EST-228', 'OF-GR-CAR', 1), ('OF-EST-228', 'OF-GR-AYU', 1), ('OF-EST-228', 'OF-OG-M12', 4.28), ('OF-EST-228', 'OF-WDF-M01', 0.42),
  ('OF-EST-228', 'OF-M-CLA', 0.2), ('OF-EST-228', 'OF-STF-M09', 0.32), ('OF-EST-228', 'OF-STF-M10', 0.09),
  ('OF-EST-211', 'OF-GR-CAR', 1), ('OF-EST-211', 'OF-GR-AYU', 1), ('OF-EST-211', 'OF-M-T26', 2.8), ('OF-EST-211', 'OF-STF-M06', 1.08),
  ('OF-EST-211', 'OF-M-ANC', 1.7), ('OF-EST-211', 'OF-M-CLA', 0.3);

DO $$
DECLARE
  v_cat  uuid;
  v_miss text;
BEGIN
  SELECT id INTO v_cat FROM public.catalogs WHERE name = 'Catálogo ObraFlow' AND organization_id IS NULL LIMIT 1;
  IF v_cat IS NULL THEN
    RAISE NOTICE 'APU de madera: no existe el Catálogo ObraFlow en esta base; no se corrige nada.';
    RETURN;
  END IF;

  UPDATE public.resources SET is_active = true WHERE catalog_id = v_cat AND code = 'OF-WDF-M01';
  INSERT INTO public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, pricing_notes, commercial_unit, conversion_factor, is_active)
  SELECT v_cat, NULL, 'OF-WDF-M01', 'Tirante de pino impregnado 2x4 para solera', 'ml', 'MATERIAL', 6856,
         'Diciembre 2026: Mercado Libre, $ 29.275 el tirante de 4,27 m en oferta (lista $ 39.033). Pedilo con 10 kg/m³ de CCA o CCB y certificado', 'ml', 1, true
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.code = 'OF-WDF-M01');

  SELECT string_agg(DISTINCT m.res_code, ', ') INTO v_miss FROM _of_madera m
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.code = m.res_code);
  IF v_miss IS NOT NULL THEN
    RAISE EXCEPTION 'APU de madera: faltan recursos en el Catálogo ObraFlow: %', v_miss;
  END IF;

  DELETE FROM public.catalog_task_yields y USING public.master_tasks t
   WHERE y.master_task_id = t.id AND t.organization_id IS NULL AND t.code IN ('OF-EST-228', 'OF-EST-211');
  INSERT INTO public.catalog_task_yields (master_task_id, resource_id, quantity)
  SELECT t.id, r.id, m.qty FROM _of_madera m
    JOIN public.master_tasks t ON t.organization_id IS NULL AND t.code = m.task_code
    JOIN public.resources r ON r.catalog_id = v_cat AND r.code = m.res_code;

  UPDATE public.master_tasks t SET description = d.description, specifications = d.specifications, updated_at = now()
    FROM (VALUES
      ('OF-EST-228', 'Bastidores de pino de 2x4 con montantes cada 40 cm, solera inferior impregnada, doble solera superior y anclajes a la fundación. La placa OSB, la aislación y el emplacado van aparte.',
       'Superficie de muro descontando aberturas. Escuadría, separación y anclajes según cálculo estructural. La madera que apoya en hormigón va siempre impregnada.'),
      ('OF-EST-211', 'Tirantes de pino de 2x6 cada 40 cm con placa OSB estructural de 18 mm clavada. No incluye piso ni cielorraso.',
       'Escuadría, separación y luz según cálculo estructural. Para luces mayores se usa una viga más alta: cambiá el tirante y revisá su precio.')
    ) d(code, description, specifications)
   WHERE t.organization_id IS NULL AND t.code = d.code;
END $$;

COMMIT;
