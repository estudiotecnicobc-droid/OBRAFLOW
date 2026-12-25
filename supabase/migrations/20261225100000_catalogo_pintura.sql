-- =============================================================================
-- Catálogo ObraFlow: 18 tareas de pintura que el asistente ofrece y no tenían análisis de precio
-- (organization_id IS NULL)
--
--   · El rubro 34 del asistente usa OF-PIN-128 a 150, que nunca se cargaron en producción (estaban en la
--     063 archivada). Cinco se resuelven con tareas que ya existen (OF-PIN-202, 203, 204, 207 y OF-PIS-209);
--     acá van las otras 18, con la composición de la 063.
--   · OF-PIN-139: el equipo de silleta hoy es el global de trabajo en altura (OF-S-SIL), así que lleva la
--     misma cantidad por m² que OF-PRE-201 y no la del alquiler por día de la 063.
--   · 4 insumos que faltaban. Los demás ya están en el catálogo y no se modifican.
--
-- Rendimientos y precios de los insumos nuevos: estimados, a validar. Idempotente.
-- No toca APU de empresas ni presupuestos.
-- Reversión: supabase/rollback/20261225100000_revertir_catalogo_pintura.sql
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _of_res (code text, name text, unit text, type text, cost numeric, notes text) ON COMMIT DROP;
INSERT INTO _of_res VALUES
  ('OF-M-ACI', 'Ácido muriático', 'l', 'MATERIAL', 2500, 'Estimado ObraFlow octubre 2026; verificar con tu proveedor'),
  ('OF-M-FGA', 'Fondo para galvanizado', 'l', 'MATERIAL', 22000, 'Estimado ObraFlow octubre 2026; verificar con tu proveedor'),
  ('OF-M-PHV', 'Protector siliconado para hormigón visto', 'l', 'MATERIAL', 16000, 'Estimado ObraFlow octubre 2026; verificar con tu proveedor'),
  ('OF-M-TRP', 'Trapo y elementos de limpieza', 'u', 'MATERIAL', 3000, 'Estimado ObraFlow octubre 2026; verificar con tu proveedor');

CREATE TEMP TABLE _of_tasks (code text, name text, unit text, category text, description text, specifications text, daily_yield numeric) ON COMMIT DROP;
INSERT INTO _of_tasks VALUES
  ('OF-PIN-128', 'Movimiento y cubrimiento de muebles', 'm²', '34 PINTURA', 'Correr los muebles al centro del ambiente, cubrirlos con nylon y volverlos a su lugar al terminar.', 'Por m² de piso', 112.5),
  ('OF-PIN-129', 'Retiro y recolocación de tapas y artefactos', 'u', '34 PINTURA', 'Desmontar tapas de llaves y tomas, apliques, cortineros y cuadros, y volver a colocarlos después de pintar.', 'Por elemento', 60.0),
  ('OF-PIN-130', 'Decapado total con removedor', 'm²', '34 PINTURA', 'Sacar todas las capas de pintura vieja con removedor y espátula hasta el revoque o la madera, y lavar.', 'Pintura muy cargada o incompatible', 11.25),
  ('OF-PIN-131', 'Repintado de mantenimiento una mano', 'm²', '34 PINTURA', 'Lijado suave y una mano de látex del mismo color sobre pintura sana. No sirve para cambiar de color.', 'Mismo color, pintura en buen estado', 52.9412),
  ('OF-PIN-132', 'Textura con rodillo', 'm²', '34 PINTURA', 'Fijador y pasta acrílica aplicada con rodillo de textura, para disimular imperfecciones de la pared.', 'Pared firme y seca', 18.0),
  ('OF-PIN-133', 'Repintado de cielorraso una mano', 'm²', '34 PINTURA', 'Una mano de látex para cielorrasos del mismo color sobre pintura sana.', 'Mismo color', 36.0),
  ('OF-PIN-135', 'Limpieza de ladrillo visto con ácido', 'm²', '34 PINTURA', 'Cepillado con ácido muriático diluido para sacar eflorescencias y restos de mezcla, y enjuague abundante.', 'Antes del hidrorrepelente', 36.0),
  ('OF-PIN-136', 'Repintado de revestimiento texturado', 'm²', '34 PINTURA', 'Lavado, fijador y dos manos de látex exterior sobre un revestimiento plástico existente. Consume más pintura por la textura.', 'Revestimiento sano', 25.7143),
  ('OF-PIN-137', 'Protector para hormigón visto', 'm²', '34 PINTURA', 'Dos manos de protector siliconado incoloro sobre hormigón visto limpio, contra humedad y manchas.', 'Hormigón limpio y seco', 60.0),
  ('OF-PIN-139', 'Trabajo con silleta o balancín', 'm²', '34 PINTURA', 'Recargo por pintar colgado en silleta o balancín con arnés y línea de vida, en medianeras o frentes altos sin andamio.', 'Se suma a la pintura de esa superficie', 60.0),
  ('OF-PIN-140', 'Esmalte en ventana o postigo de madera', 'u', '34 PINTURA', 'Lijado, masillado de juntas, fondo y dos manos de esmalte en una ventana o postigo de madera de hasta 1,5 m², ambas caras.', 'Por unidad', 6.0),
  ('OF-PIN-141', 'Esmalte en zócalos de madera', 'ml', '34 PINTURA', 'Lijado y dos manos de esmalte en zócalos de madera, encintando el piso.', 'Medido por metro lineal', 150.0),
  ('OF-PIN-142', 'Impregnante en madera exterior', 'm²', '34 PINTURA', 'Lijado y tres manos de impregnante con filtro solar en deck, pérgolas, cercos o revestimientos de madera exterior.', 'Madera seca y limpia', 22.5),
  ('OF-PIN-143', 'Tratamiento de óxido con convertidor', 'm²', '34 PINTURA', 'Cepillado con cepillo de acero y convertidor de óxido en herrería muy oxidada, antes de pintar.', 'Óxido avanzado', 25.7143),
  ('OF-PIN-145', 'Esmalte sobre chapa galvanizada', 'm²', '34 PINTURA', 'Desengrasado, fondo para galvanizado y dos manos de esmalte. Sin el fondo, la pintura se descascara.', 'Portones, cenefas, conductos', 20.0),
  ('OF-PIN-148', 'Recargo por obra habitada', 'm²', '34 PINTURA', 'Tiempo extra por trabajar con la casa ocupada: cortes de tarea, orden diario y más cuidado. Se aplica a paredes y cielorrasos.', 'Alrededor de un 20 % más de mano de obra', 128.5714),
  ('OF-PIN-149', 'Recargo por trabajo en altura', 'm²', '34 PINTURA', 'Tiempo extra para pintar paredes o techos de más de 3 m: armado y movimiento de andamio de caballetes o escalera doble.', 'Dobles alturas y cajas de escalera', 75.0),
  ('OF-PIN-150', 'Limpieza final de pintura', 'm²', '34 PINTURA', 'Retiro de cintas y nylon, limpieza de salpicaduras en vidrios, pisos y herrajes, y retiro de residuos.', 'Por m² de piso', 225.0);

CREATE TEMP TABLE _of_yields (task_code text, res_code text, qty numeric) ON COMMIT DROP;
INSERT INTO _of_yields VALUES
  ('OF-PIN-128', 'OF-GR-AYU', 1),
  ('OF-PIN-128', 'OF-M-NYL', 0.5),
  ('OF-PIN-129', 'OF-GR-PIN', 1),
  ('OF-PIN-130', 'OF-GR-PIN', 1),
  ('OF-PIN-130', 'OF-M-REM', 0.4),
  ('OF-PIN-130', 'OF-M-LIJ', 0.5),
  ('OF-PIN-131', 'OF-GR-PIN', 1),
  ('OF-PIN-131', 'OF-M-LXI', 0.12),
  ('OF-PIN-131', 'OF-M-LIJ', 0.05),
  ('OF-PIN-132', 'OF-GR-PIN', 1),
  ('OF-PIN-132', 'OF-M-FIX', 0.1),
  ('OF-PIN-132', 'OF-M-RAC', 1.2),
  ('OF-PIN-133', 'OF-GR-PIN', 1),
  ('OF-PIN-133', 'OF-M-LXC', 0.13),
  ('OF-PIN-133', 'OF-M-LIJ', 0.03),
  ('OF-PIN-135', 'OF-GR-PIN', 1),
  ('OF-PIN-135', 'OF-M-ACI', 0.1),
  ('OF-PIN-135', 'OF-M-LIJ', 0.05),
  ('OF-PIN-136', 'OF-GR-PIN', 1),
  ('OF-PIN-136', 'OF-M-FIX', 0.1),
  ('OF-PIN-136', 'OF-M-LXE', 0.3),
  ('OF-PIN-136', 'OF-M-LIJ', 0.02),
  ('OF-PIN-137', 'OF-GR-PIN', 1),
  ('OF-PIN-137', 'OF-M-PHV', 0.25),
  ('OF-PIN-139', 'OF-GR-PIN', 1),
  ('OF-PIN-139', 'OF-S-SIL', 0.004),
  ('OF-PIN-140', 'OF-GR-PIN', 1),
  ('OF-PIN-140', 'OF-M-ENP', 0.1),
  ('OF-PIN-140', 'OF-M-ESM', 0.35),
  ('OF-PIN-140', 'OF-M-LIJ', 1.5),
  ('OF-PIN-141', 'OF-GR-PIN', 1),
  ('OF-PIN-141', 'OF-M-ESM', 0.02),
  ('OF-PIN-141', 'OF-M-LIJ', 0.02),
  ('OF-PIN-142', 'OF-GR-PIN', 1),
  ('OF-PIN-142', 'OF-M-IMG', 0.25),
  ('OF-PIN-142', 'OF-M-LIJ', 0.2),
  ('OF-PIN-143', 'OF-GR-PIN', 1),
  ('OF-PIN-143', 'OF-M-ANT', 0.12),
  ('OF-PIN-143', 'OF-M-LIJ', 0.3),
  ('OF-PIN-145', 'OF-GR-PIN', 1),
  ('OF-PIN-145', 'OF-M-FGA', 0.1),
  ('OF-PIN-145', 'OF-M-ESM', 0.2),
  ('OF-PIN-145', 'OF-M-LIJ', 0.05),
  ('OF-PIN-148', 'OF-GR-PIN', 1),
  ('OF-PIN-149', 'OF-GR-PIN', 1),
  ('OF-PIN-150', 'OF-GR-PIN', 1),
  ('OF-PIN-150', 'OF-M-TRP', 0.02);

DO $$
DECLARE
  v_cat  uuid;
  t      record;
  v_id   uuid;
  v_miss text;
BEGIN
  SELECT id INTO v_cat FROM public.catalogs WHERE name = 'Catálogo ObraFlow' AND organization_id IS NULL LIMIT 1;
  IF v_cat IS NULL THEN
    RAISE NOTICE 'Pintura: no existe el Catálogo ObraFlow en esta base; no se carga nada.';
    RETURN;
  END IF;

  UPDATE public.resources r SET is_active = true FROM _of_res s WHERE r.catalog_id = v_cat AND r.code = s.code;
  INSERT INTO public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, pricing_notes, commercial_unit, conversion_factor, is_active)
  SELECT v_cat, NULL, s.code, s.name, s.unit, s.type, s.cost, s.notes, s.unit, 1, true
    FROM _of_res s
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.code = s.code);

  SELECT string_agg(DISTINCT y.res_code, ', ') INTO v_miss FROM _of_yields y
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.code = y.res_code);
  IF v_miss IS NOT NULL THEN
    RAISE EXCEPTION 'Pintura: faltan recursos en el Catálogo ObraFlow: %', v_miss;
  END IF;

  FOR t IN SELECT * FROM _of_tasks LOOP
    SELECT id INTO v_id FROM public.master_tasks
     WHERE organization_id IS NULL AND code = t.code
     ORDER BY is_active DESC, created_at LIMIT 1;
    IF v_id IS NULL THEN
      INSERT INTO public.master_tasks (organization_id, code, name, unit, category, description, specifications,
                                       daily_yield, fixed_cost, tags, source_metadata, is_active)
      VALUES (NULL, t.code, t.name, t.unit, t.category, t.description, t.specifications, t.daily_yield, 0,
              '["base-maestra","presupuesto-rapido"]'::jsonb,
              jsonb_build_object('source', 'catalogo-obraflow', 'version', '2026-12-pintura', 'rendimiento', 'estimado'), true)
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
