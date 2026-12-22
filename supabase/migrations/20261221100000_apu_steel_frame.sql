-- =============================================================================
-- Steel frame en el Catálogo ObraFlow (organization_id IS NULL)
--
--   · 10 insumos OF-STF-M.. con precios con IVA relevados el 21/12/2026; la fuente de cada uno
--     queda en resources.pricing_notes.
--   · 7 APU OF-STF-101 a 107: estructura de muros, OSB, lana, emplacado interior (estándar y RH),
--     entrepiso seco y EIFS sobre OSB.
-- Consumos: perfilería y tornillos según el caso de referencia de la calculadora de servidos.ar
-- (PGC 100 cada 40 cm, muro de 2,60 m), con su merma por corte, más anclajes y flejes estimados.
-- Rendimientos de mano de obra estimados: hay que verificarlos en obra.
--
-- Idempotente. No toca APU de empresas ni presupuestos. El asistente de inicio ofrece steel frame
-- cuando existe OF-STF-101.
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _of_res (code text, name text, unit text, cost numeric, notes text) ON COMMIT DROP;
INSERT INTO _of_res VALUES
  ('OF-STF-M01', 'Perfil PGC 100 x 0,90 mm para steel frame', 'ml', 6167, 'Diciembre 2026: servidos.ar, $ 37.000 la barra de 6 m (Kalmat $ 37.543 de lista, Mercado Libre $ 33.911)'),
  ('OF-STF-M02', 'Perfil PGU 100 x 0,90 mm para steel frame', 'ml', 5083, 'Diciembre 2026: servidos.ar, $ 30.500 la barra de 6 m (Kalmat $ 32.893 de lista, Mercado Libre $ 28.019)'),
  ('OF-STF-M03', 'Perfil PGC 200 x 1,29 mm para steel frame', 'ml', 13325, 'Diciembre 2026: Kalmat, $ 79.951 de lista la barra de 6 m (AISPLAC $ 14.524/ml, Mercado Libre $ 69.405 la barra)'),
  ('OF-STF-M04', 'Perfil PGU 200 x 1,29 mm para steel frame', 'ml', 10889, 'Diciembre 2026: Mercado Libre, $ 65.335 la barra de 6 m (AISPLAC $ 13.152/ml)'),
  ('OF-STF-M05', 'Placa OSB estructural 11,1 mm', 'm²', 11609, 'Diciembre 2026: Martel, $ 34.560 la placa de 1,22 x 2,44 m (Neomat $ 30.614, AISPLAC $ 35.357)'),
  ('OF-STF-M06', 'Placa OSB estructural 18,3 mm', 'm²', 19582, 'Diciembre 2026: AISPLAC, $ 58.292 la placa de 1,22 x 2,44 m'),
  ('OF-STF-M07', 'Lana de vidrio 100 mm con aluminio para muros', 'm²', 20750, 'Diciembre 2026: Aremat Puerto, $ 174.297 el rollo de 8,4 m² (Mercado Libre $ 155.153 a $ 204.326)'),
  ('OF-STF-M08', 'Tornillo hexagonal 10 x 3/4" punta mecha', 'u', 44, 'Diciembre 2026: servidos.ar, promedio de tornillos en caja de corralón'),
  ('OF-STF-M09', 'Anclaje químico con varilla 12 x 160 mm y arandela', 'u', 12600, 'Diciembre 2026: Steel Holding, varilla $ 5.188 y ampolla $ 6.908, más arandela Barbieri $ 487; precios web sin fecha, verificar con tu proveedor');

INSERT INTO _of_res
SELECT 'OF-STF-M10', 'Conector de tracción para anclaje de panel', 'u', 31913, 'Diciembre 2026: Barbieri tienda digital, Simpson Strong-Tie S/LTTP2';

CREATE TEMP TABLE _of_tasks (code text, name text, category text, description text, specifications text, daily_yield numeric) ON COMMIT DROP;
INSERT INTO _of_tasks VALUES
  ('OF-STF-101', 'Estructura de muros portantes en steel frame', '05 ESTRUCTURAS RESISTENTES', 'Paneles de perfiles galvanizados PGC y PGU de 100 mm con montantes cada 40 cm, dinteles, flejes y anclajes a la fundación.', 'Superficie de muro descontando aberturas. Espesor y separación según cálculo estructural.', 12),
  ('OF-STF-102', 'Placa OSB de rigidización en muros', '06 MAMPOSTERÍA, Y OTROS CERRAMIENTOS', 'Placa OSB estructural de 11,1 mm atornillada a la cara exterior de los paneles.', 'Tornillos cada 10 cm en el borde y cada 20 cm en montantes intermedios', 30),
  ('OF-STF-103', 'Lana de vidrio 100 mm en muros de steel frame', '07 AISLACIONES EN MUROS', 'Lana de vidrio de 100 mm con barrera de vapor entre los montantes de los muros exteriores.', 'La barrera de vapor va hacia el lado interior', 60),
  ('OF-STF-104', 'Emplacado interior sobre steel frame', '15 YESERIA', 'Placa de yeso de 12,5 mm atornillada a los montantes. El masillado y la pintura van aparte.', 'Una placa por cara', 28),
  ('OF-STF-105', 'Emplacado interior resistente a la humedad sobre steel frame', '15 YESERIA', 'Placa verde de 12,5 mm en baños, cocina y lavadero.', 'Una placa por cara', 28),
  ('OF-STF-106', 'Entrepiso seco en steel frame', '05 ESTRUCTURAS RESISTENTES', 'Vigas PGC de 200 mm cada 40 cm, cenefas PGU y placa OSB de 18 mm atornillada.', 'Para luces de hasta unos 4 m, según cálculo estructural', 9),
  ('OF-STF-107', 'Aislación EIFS sobre placa OSB', '14 REVESTIMIENTOS', 'Placas de EPS pegadas y fijadas sobre la barrera, con base coat y malla de fibra de vidrio.', 'La terminación texturada va aparte', 10);

CREATE TEMP TABLE _of_yields (task_code text, res_code text, qty numeric) ON COMMIT DROP;
INSERT INTO _of_yields VALUES
  ('OF-STF-101', 'OF-MO-OE', 1), ('OF-STF-101', 'OF-MO-AY', 1),
  ('OF-STF-101', 'OF-STF-M01', 4.7), ('OF-STF-101', 'OF-STF-M02', 1.1), ('OF-STF-101', 'OF-STF-M08', 8),
  ('OF-STF-101', 'OF-STF-M09', 0.32), ('OF-STF-101', 'OF-STF-M10', 0.09), ('OF-STF-101', 'OF-DUR-M13', 0.5),
  ('OF-STF-102', 'OF-MO-OE', 1), ('OF-STF-102', 'OF-MO-AY', 1),
  ('OF-STF-102', 'OF-STF-M05', 1.1), ('OF-STF-102', 'OF-DUR-M53', 25),
  ('OF-STF-103', 'OF-GR-DUR', 1), ('OF-STF-103', 'OF-STF-M07', 1.05),
  ('OF-STF-104', 'OF-GR-DUR', 1), ('OF-STF-104', 'OF-GR-AYU', 1),
  ('OF-STF-104', 'OF-DUR-M35', 0.37), ('OF-STF-104', 'OF-DUR-M57', 14),
  ('OF-STF-105', 'OF-GR-DUR', 1), ('OF-STF-105', 'OF-GR-AYU', 1),
  ('OF-STF-105', 'OF-DUR-M40', 0.37), ('OF-STF-105', 'OF-DUR-M57', 14),
  ('OF-STF-106', 'OF-MO-OE', 1), ('OF-STF-106', 'OF-MO-AY', 1),
  ('OF-STF-106', 'OF-STF-M03', 2.9), ('OF-STF-106', 'OF-STF-M04', 0.5), ('OF-STF-106', 'OF-STF-M06', 1.08),
  ('OF-STF-106', 'OF-STF-M08', 10), ('OF-STF-106', 'OF-DUR-M53', 22),
  ('OF-STF-107', 'OF-GR-DUR', 1), ('OF-STF-107', 'OF-GR-AYU', 1),
  ('OF-STF-107', 'OF-DUR-M02', 1.05), ('OF-STF-107', 'OF-DUR-M08', 0.2), ('OF-STF-107', 'OF-DUR-M15', 0.023),
  ('OF-STF-107', 'OF-DUR-M51', 4);

DO $$
DECLARE
  v_cat  uuid;
  t      record;
  v_id   uuid;
  v_miss text;
BEGIN
  SELECT id INTO v_cat FROM public.catalogs WHERE name = 'Catálogo ObraFlow' AND organization_id IS NULL LIMIT 1;
  IF v_cat IS NULL THEN
    RAISE NOTICE 'Steel frame: no existe el Catálogo ObraFlow en esta base; no se carga nada.';
    RETURN;
  END IF;

  UPDATE public.resources r SET name = s.name, unit = s.unit, type = 'MATERIAL', base_cost = s.cost,
         pricing_notes = s.notes, commercial_unit = s.unit, conversion_factor = 1, is_active = true
    FROM _of_res s WHERE r.catalog_id = v_cat AND r.code = s.code;
  INSERT INTO public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, pricing_notes, commercial_unit, conversion_factor, is_active)
  SELECT v_cat, NULL, s.code, s.name, s.unit, 'MATERIAL', s.cost, s.notes, s.unit, 1, true
    FROM _of_res s
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.code = s.code);

  SELECT string_agg(DISTINCT y.res_code, ', ') INTO v_miss FROM _of_yields y
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.code = y.res_code);
  IF v_miss IS NOT NULL THEN
    RAISE EXCEPTION 'Steel frame: faltan recursos en el Catálogo ObraFlow: %', v_miss;
  END IF;

  FOR t IN SELECT * FROM _of_tasks LOOP
    SELECT id INTO v_id FROM public.master_tasks
     WHERE organization_id IS NULL AND code = t.code
     ORDER BY is_active DESC, created_at LIMIT 1;
    IF v_id IS NULL THEN
      INSERT INTO public.master_tasks (organization_id, code, name, unit, category, description, specifications,
                                       daily_yield, fixed_cost, tags, source_metadata, is_active)
      VALUES (NULL, t.code, t.name, 'm²', t.category, t.description, t.specifications, t.daily_yield, 0,
              '["presupuesto-rapido","base-maestra","steel-frame"]'::jsonb,
              jsonb_build_object('source', 'catalogo-obraflow', 'version', '2026-12-steel-frame'), true)
      RETURNING id INTO v_id;
    ELSE
      UPDATE public.master_tasks SET
        name = t.name, unit = 'm²', category = t.category, description = t.description,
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
