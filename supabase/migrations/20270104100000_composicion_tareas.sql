-- =============================================================================
-- Catálogo ObraFlow (organization_id IS NULL): composición de las tareas. Aprobado por Gonzalo el 2-ene-2027.
-- 1) Insumos que faltaban o sobraban. 2) Split con cobre y preinstalación solo eléctrica.
-- 3) Zócalo por material y precio del MDF. 4) Herramientas de mano: 3 % de la mano de obra UOCRA.
-- No toca catálogos de empresas ni presupuestos. Se puede repetir.
-- Reversión: supabase/rollback/20270104100000_revertir_composicion_tareas.sql
-- =============================================================================

BEGIN;

CREATE TEMP TABLE _ct_res (code text, name text, unit text, cost numeric, nota text) ON COMMIT DROP;
INSERT INTO _ct_res VALUES
  ('OF-M-HMO', 'Herramientas de mano (3 % de la mano de obra)', 'h', 450.62, '3 % de la hora de oficial UOCRA de enero 2027 con 116 % de cargas. Si se actualiza la escala, actualizar este valor'),
  ('OF-M-ZPS', 'Zócalo de poliestireno blanco 7 cm', 'ml', 5360, 'Referencia web, enero 2027: mediana de 3 precios de 2 tiendas, tiras de 2,44 y 2,90 m (Miceli, Moncalieri). Sin flete'),
  ('OF-M-ZPI', 'Zócalo de pino finger 7 cm', 'ml', 3000, 'Referencia web, enero 2027: mediana de 3 precios de 2 tiendas, tira de 3,05 m (Maderas Don Otto, Mamut Deco). Sin flete');

CREATE TEMP TABLE _ct_tasks (code text, name text, unit text, category text, description text, specifications text, daily_yield numeric) ON COMMIT DROP;
INSERT INTO _ct_tasks VALUES
  ('OF-VEN-003', 'Preinstalación de cañería embutida para split', 'u', '29 AIRE ACONDICIONADO', 'Cañería de cobre aislada, cable de interconexión y desagüe embutidos antes del revoque. No incluye canaletas, toma eléctrica ni equipo.', 'Hasta 4 m. El split ya trae 3 m de cobre y el cable: si cargás esta tarea, sacalos del análisis del split para no cobrarlos dos veces.', 2),
  ('OF-ZOC-105', 'Zócalo de poliestireno', 'ml', '12 ZOCALOS', 'Zócalo de poliestireno de 7 cm pegado con sellador, con encuentros a inglete.', 'Resiste la humedad. No incluye pintura.', 90),
  ('OF-ZOC-106', 'Zócalo de madera', 'ml', '12 ZOCALOS', 'Zócalo de pino finger de 7 cm atornillado, con encuentros a inglete.', 'No incluye pintura ni barniz.', 60);

CREATE TEMP TABLE _ct_txt (code text, d0 text, d1 text, s0 text, s1 text, y0 numeric, y1 numeric) ON COMMIT DROP;
INSERT INTO _ct_txt VALUES
  ('OF-VEN-002', 'Cañería de cobre, desagüe y toma para colocar un split más adelante. No incluye el equipo.', 'Línea eléctrica, térmica y toma para colocar un split más adelante. No incluye cañería de cobre, desagüe ni equipo.', 'Cañería de cobre, desagüe y toma', 'Solo la parte eléctrica', 1, 2),
  ('OF-AAC-101', 'Equipo inverter frío/calor provisto, instalado, con vacío y puesta en marcha.', 'Equipo inverter frío/calor provisto, instalado, con hasta 3 m de cañería de cobre, vacío y puesta en marcha. El desagüe va aparte.', 'Ambientes hasta 20 m²; requiere preinstalación', 'Ambientes hasta 20 m²; requiere preinstalación eléctrica', 2.25, 2.25),
  ('OF-AAC-102', 'Equipo inverter frío/calor provisto e instalado.', 'Equipo inverter frío/calor provisto e instalado, con hasta 3 m de cañería de cobre. El desagüe va aparte.', 'Ambientes de 20 a 30 m²', 'Ambientes de 20 a 30 m²', 2.25, 2.25),
  ('OF-AAC-103', 'Equipo inverter frío/calor provisto e instalado.', 'Equipo inverter frío/calor provisto e instalado, con hasta 3 m de cañería de cobre. El desagüe va aparte.', 'Ambientes de 30 a 40 m²', 'Ambientes de 30 a 40 m²', 1.8, 1.8),
  ('OF-EXC-201', 'Pozos a mano por tramos alternados junto a la medianera, con la tierra acopiada al pie. No incluye apuntalamiento, retiro de tierra ni hormigón.', 'Pozos a mano por tramos alternados junto a la medianera, con la tierra acopiada al pie. No incluye apuntalamiento, retiro de tierra ni hormigón.', 'Se mide el volumen en el terreno, sin esponjar. El orden y el ancho de los tramos los fija el calculista.', 'Se mide el volumen en el terreno, sin esponjar. El orden y el ancho de los tramos los fija el calculista. El entibado va aparte: sumá «Entibado y apuntalamiento de excavación».', 1.5, 1.5),
  ('OF-EXC-202', 'Pozos para bases a más de 1,50 m, con extracción de la tierra por balde o plataforma. No incluye entibado ni retiro.', 'Pozos para bases a más de 1,50 m, con extracción de la tierra por balde o plataforma. No incluye entibado ni retiro.', 'Se mide el volumen en el terreno, sin esponjar. A esa profundidad hay que entibar o dar talud.', 'Se mide el volumen en el terreno, sin esponjar. A esa profundidad hay que entibar o dar talud. El entibado va aparte: sumá «Entibado y apuntalamiento de excavación».', 2, 2),
  ('OF-FUN-202', 'Recalce del cimiento vecino con ladrillo común y mortero de cemento 1:3, por tramos alternados y con retacado contra el cimiento. No incluye excavación ni apuntalamiento.', 'Recalce del cimiento vecino con ladrillo común y mortero de cemento 1:3, por tramos alternados y con retacado contra el cimiento. No incluye excavación ni apuntalamiento.', 'Procedimiento y ancho de tramos según el calculista.', 'Procedimiento y ancho de tramos según el calculista. El apuntalamiento va aparte y depende del cálculo.', 0.8654, 0.8654),
  ('OF-DEM-020', 'Abrir el hueco en la pared de la casa para la puerta al nuevo dormitorio. El dintel va aparte.', 'Abrir el hueco en la pared de la casa para la puerta al nuevo dormitorio. El dintel va aparte.', 'Para la puerta de comunicación', 'Para la puerta de comunicación. Incluye 2 puntales como mínimo estimado: la cantidad real sale del cálculo.', 1, 1),
  ('OF-ZOC-001', 'Zócalo a lo largo de las paredes, sin puertas ni muebles.', 'Zócalo a lo largo de las paredes, sin puertas ni muebles.', 'Zócalo de poliestireno o madera genérico', 'De MDF. Para otro material hay una tarea de cada tipo.', 30, 30),
  ('OF-ZOC-002', 'Zócalos nuevos del mismo material del piso o de madera.', 'Zócalos nuevos del mismo material del piso o de madera.', 'Del mismo material o madera', 'De MDF. Para otro material hay una tarea de cada tipo.', 30, 30),
  ('OF-PIS-004', 'Barrera contra la humedad y piso de madera colocado, pulido y plastificado.', 'Barrera contra la humedad y piso de madera pegado, pulido y plastificado.', 'Entablonado o parquet pegado', 'Entablonado o parquet pegado', 8, 8);

CREATE TEMP TABLE _ct_quitar (task text, res text, qty numeric) ON COMMIT DROP;
INSERT INTO _ct_quitar VALUES
  ('OF-ZOC-001', 'OF-M-ADC', 0.5),
  ('OF-ZOC-002', 'OF-M-ADC', 0.5),
  ('OF-VEN-002', 'OF-M-CU', 4),
  ('OF-VEN-002', 'OF-M-P40', 4),
  ('OF-VEN-002', 'OF-M-APV', 2);

CREATE TEMP TABLE _ct_agregar (task text, res text, qty numeric) ON COMMIT DROP;
INSERT INTO _ct_agregar VALUES
  ('OF-ZOC-001', 'OF-M-FIJ', 1),
  ('OF-ZOC-002', 'OF-M-FIJ', 1),
  ('OF-EQU-003', 'OF-M-FLG', 1),
  ('OF-EQU-004', 'OF-M-FLG', 1),
  ('OF-PIS-004', 'OF-RT-M02', 1),
  ('OF-PIS-004', 'OF-E-LIJ', 0.03),
  ('OF-FUN-003', 'OF-M-SEP', 27),
  ('OF-FUN-003', 'OF-M-DES', 0.75),
  ('OF-FUN-009', 'OF-M-SEP', 27),
  ('OF-FUN-009', 'OF-M-DES', 0.75),
  ('OF-FUN-103', 'OF-M-SEP', 20),
  ('OF-FUN-103', 'OF-M-DES', 0.6),
  ('OF-DMT-033', 'OF-M-SEP', 40),
  ('OF-DMT-033', 'OF-M-DES', 0.9),
  ('OF-FUN-101', 'OF-M-SEP', 20),
  ('OF-FUN-101', 'OF-M-DES', 0.12),
  ('OF-FUN-003', 'OF-E-VIB', 0.15),
  ('OF-FUN-009', 'OF-E-VIB', 0.15),
  ('OF-FUN-103', 'OF-E-VIB', 0.15),
  ('OF-DMT-033', 'OF-E-VIB', 0.15),
  ('OF-FUN-101', 'OF-E-VIB', 0.15),
  ('OF-FUN-104', 'OF-E-VIB', 0.15),
  ('OF-EST-210', 'OF-E-VIB', 0.012),
  ('OF-EXT-205', 'OF-E-VIB', 0.024),
  ('OF-DEM-020', 'OF-M-PUN', 2),
  ('OF-FUN-001', 'OF-E-HOR', 0.0125),
  ('OF-FUN-002', 'OF-E-HOR', 0.15),
  ('OF-FUN-202', 'OF-E-HOR', 0.081),
  ('OF-FUN-210', 'OF-E-HOR', 0.0525),
  ('OF-MAM-001', 'OF-E-HOR', 0.0065),
  ('OF-MAM-002', 'OF-E-HOR', 0.0065),
  ('OF-MAM-101', 'OF-E-HOR', 0.0113),
  ('OF-MAM-102', 'OF-E-HOR', 0.025),
  ('OF-MAM-103', 'OF-E-HOR', 0.0113),
  ('OF-MAM-105', 'OF-E-HOR', 0.0047),
  ('OF-MAM-107', 'OF-E-HOR', 0.0079),
  ('OF-MAM-108', 'OF-E-HOR', 0.0039),
  ('OF-MAM-110', 'OF-E-HOR', 0.0825),
  ('OF-MAM-201', 'OF-E-HOR', 0.0144),
  ('OF-MAM-202', 'OF-E-HOR', 0.0052),
  ('OF-MAM-205', 'OF-E-HOR', 0.0039),
  ('OF-MAM-208', 'OF-E-HOR', 0.0048),
  ('OF-MAM-210', 'OF-E-HOR', 0.0065),
  ('OF-MAM-211', 'OF-E-HOR', 0.0119),
  ('OF-MAM-212', 'OF-E-HOR', 0.0052),
  ('OF-MAM-214', 'OF-E-HOR', 0.0044),
  ('OF-AIS-001', 'OF-E-HOR', 0.0052),
  ('OF-AIS-101', 'OF-E-HOR', 0.0039),
  ('OF-AIS-201', 'OF-E-HOR', 0.0071),
  ('OF-REV-001', 'OF-E-HOR', 0.005),
  ('OF-REV-006', 'OF-E-HOR', 0.005),
  ('OF-REV-007', 'OF-E-HOR', 0.005),
  ('OF-REV-008', 'OF-E-HOR', 0.005),
  ('OF-REV-009', 'OF-E-HOR', 0.0052),
  ('OF-REV-101', 'OF-E-HOR', 0.0045),
  ('OF-REV-202', 'OF-E-HOR', 0.0079),
  ('OF-REV-203', 'OF-E-HOR', 0.0064),
  ('OF-REV-204', 'OF-E-HOR', 0.005),
  ('OF-REV-205', 'OF-E-HOR', 0.0081),
  ('OF-CON-001', 'OF-E-HOR', 0.0275),
  ('OF-CON-002', 'OF-E-HOR', 0.03),
  ('OF-CON-003', 'OF-E-HOR', 0.03),
  ('OF-CON-004', 'OF-E-HOR', 0.02),
  ('OF-CON-101', 'OF-E-HOR', 0.0375),
  ('OF-CON-103', 'OF-E-HOR', 0.0187),
  ('OF-CON-104', 'OF-E-HOR', 0.025),
  ('OF-CON-201', 'OF-E-HOR', 0.0275),
  ('OF-CON-203', 'OF-E-HOR', 0.2794),
  ('OF-CAR-001', 'OF-E-HOR', 0.0058),
  ('OF-CAR-002', 'OF-E-HOR', 0.0065),
  ('OF-CAR-004', 'OF-E-HOR', 0.0079),
  ('OF-CAR-101', 'OF-E-HOR', 0.0071),
  ('OF-CAR-103', 'OF-E-HOR', 0.0065),
  ('OF-CAR-201', 'OF-E-HOR', 0.0105),
  ('OF-CAR-204', 'OF-E-HOR', 0.0039),
  ('OF-PIS-107', 'OF-E-HOR', 0.0075),
  ('OF-PIS-205', 'OF-E-HOR', 0.0075),
  ('OF-CUB-006', 'OF-E-HOR', 0.0065),
  ('OF-CAL-106', 'OF-E-HOR', 0.0131),
  ('OF-EXT-001', 'OF-E-HOR', 0.025),
  ('OF-EXT-103', 'OF-E-HOR', 0.01),
  ('OF-EXT-201', 'OF-E-HOR', 0.0404),
  ('OF-EXT-207', 'OF-E-HOR', 0.0699),
  ('OF-EXT-208', 'OF-E-HOR', 0.0141),
  ('OF-EXT-209', 'OF-E-HOR', 0.0375),
  ('OF-DEM-005', 'OF-E-MAR', 0.0429),
  ('OF-DEM-006', 'OF-E-MAR', 0.075),
  ('OF-DEM-007', 'OF-E-MAR', 0.05),
  ('OF-DEM-008', 'OF-E-MAR', 0.075),
  ('OF-DEM-009', 'OF-E-MAR', 0.075),
  ('OF-DEM-018', 'OF-E-MAR', 0.075),
  ('OF-DEM-201', 'OF-E-MAR', 0.05),
  ('OF-DEM-020', 'OF-E-MAR', 0.6),
  ('OF-DEM-020', 'OF-E-AMO', 0.5),
  ('OF-DEM-010', 'OF-E-AMO', 0.025),
  ('OF-DEM-011', 'OF-E-AMO', 0.02),
  ('OF-DEM-001', 'OF-M-BOL', 2),
  ('OF-DEM-002', 'OF-M-BOL', 2),
  ('OF-DEM-003', 'OF-M-BOL', 1),
  ('OF-DEM-016', 'OF-M-BOL', 0.1),
  ('OF-DEM-017', 'OF-M-BOL', 0.5),
  ('OF-DEM-207', 'OF-M-BOL', 0.3),
  ('OF-DEM-003', 'OF-M-TAG', 2),
  ('OF-EXC-005', 'OF-S-PLV', 0.125),
  ('OF-EXC-004', 'OF-S-PLV', 0.125),
  ('OF-FUN-008', 'OF-E-TAL', 0.0312),
  ('OF-GAS-001', 'OF-IN-M57', 0.08),
  ('OF-GAS-104', 'OF-IN-M57', 0.08),
  ('OF-INC-110', 'OF-IN-M49', 0.5),
  ('OF-INC-110', 'OF-M-ANT', 0.02),
  ('OF-INC-110', 'OF-M-ESM', 0.04),
  ('OF-INC-111', 'OF-M-ARG', 0.04),
  ('OF-INC-111', 'OF-M-CEM', 15),
  ('OF-SAN-117', 'OF-M-FIJ', 2),
  ('OF-SAN-118', 'OF-M-FIJ', 2),
  ('OF-SAN-119', 'OF-M-FIJ', 2),
  ('OF-SAN-125', 'OF-M-FIJ', 4),
  ('OF-INC-109', 'OF-M-FIJ', 4),
  ('OF-INC-105', 'OF-M-FIJ', 4),
  ('OF-INC-108', 'OF-M-FIJ', 2),
  ('OF-CAL-101', 'OF-M-FIJ', 4),
  ('OF-CAL-102', 'OF-M-FIJ', 4),
  ('OF-CAL-109', 'OF-M-FIJ', 4),
  ('OF-ELE-004', 'OF-M-FIJ', 4),
  ('OF-ELE-104', 'OF-M-FIJ', 4),
  ('OF-ELE-109', 'OF-M-FIJ', 2),
  ('OF-ELE-111', 'OF-M-FIJ', 4),
  ('OF-COM-103', 'OF-M-FIJ', 4),
  ('OF-COM-104', 'OF-M-FIJ', 2),
  ('OF-SEG-101', 'OF-M-FIJ', 4),
  ('OF-SEG-103', 'OF-M-FIJ', 2),
  ('OF-VEN-105', 'OF-M-FIJ', 3),
  ('OF-SAN-106', 'OF-M-FIJ', 4),
  ('OF-SAN-123', 'OF-M-APV', 1),
  ('OF-SAN-106', 'OF-M-LLP', 2),
  ('OF-CAL-102', 'OF-M-ATF', 4),
  ('OF-CAL-102', 'OF-M-LLP', 2),
  ('OF-VEN-105', 'OF-M-CIN', 2.2),
  ('OF-VEN-105', 'OF-M-MAS', 0.5),
  ('OF-AAC-101', 'OF-M-CU', 3),
  ('OF-AAC-101', 'OF-IN-M69', 4),
  ('OF-AAC-102', 'OF-M-CU', 3),
  ('OF-AAC-102', 'OF-IN-M69', 4),
  ('OF-AAC-103', 'OF-M-CU', 3),
  ('OF-AAC-103', 'OF-IN-M69', 4),
  ('OF-CUB-010', 'OF-M-SEL', 0.03),
  ('OF-PIN-124', 'OF-M-ANT', 0.08),
  ('OF-PIN-123', 'OF-M-ANT', 0.01),
  ('OF-EXT-101', 'OF-M-SJU', 0.1),
  ('OF-SAN-125', 'OF-M-CAN', 1),
  ('OF-VEN-003', 'OF-GR-AAC', 1),
  ('OF-VEN-003', 'OF-GR-AYU', 1),
  ('OF-VEN-003', 'OF-M-CU', 4),
  ('OF-VEN-003', 'OF-IN-M69', 4),
  ('OF-VEN-003', 'OF-M-P40', 4),
  ('OF-VEN-003', 'OF-M-APV', 2),
  ('OF-ZOC-105', 'OF-GR-CAR', 1),
  ('OF-ZOC-105', 'OF-M-ZPS', 1.05),
  ('OF-ZOC-105', 'OF-M-SEL', 0.08),
  ('OF-ZOC-106', 'OF-GR-CAR', 1),
  ('OF-ZOC-106', 'OF-M-ZPI', 1.05),
  ('OF-ZOC-106', 'OF-M-FIJ', 1.5);

DO $$
DECLARE v_cat uuid; v_miss text;
BEGIN
  SELECT catalog_id INTO STRICT v_cat FROM public.resources
   WHERE organization_id IS NULL AND is_active AND code = 'OF-MO-OF';

  INSERT INTO public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, pricing_notes, commercial_unit, conversion_factor, is_active)
  SELECT v_cat, NULL, r.code, r.name, r.unit, 'MATERIAL', r.cost, r.nota, r.unit, 1, true FROM _ct_res r
   WHERE NOT EXISTS (SELECT 1 FROM public.resources x WHERE x.catalog_id = v_cat AND x.code = r.code);

  INSERT INTO public.master_tasks (organization_id, code, name, unit, category, description, specifications, daily_yield, fixed_cost, tags, source_metadata, is_active)
  SELECT NULL, t.code, t.name, t.unit, t.category, t.description, t.specifications, t.daily_yield, 0, '["base-maestra"]'::jsonb,
         '{"source":"catalogo-obraflow","version":"2027-01-composicion","rendimiento":"estimado"}'::jsonb, true
    FROM _ct_tasks t
   WHERE NOT EXISTS (SELECT 1 FROM public.master_tasks x WHERE x.organization_id IS NULL AND x.code = t.code);

  SELECT string_agg(DISTINCT c, ', ') INTO v_miss FROM (
    SELECT task c FROM _ct_agregar UNION SELECT task FROM _ct_quitar UNION SELECT code FROM _ct_txt) z
   WHERE (SELECT count(*) FROM public.master_tasks m WHERE m.organization_id IS NULL AND m.is_active AND m.code = z.c) <> 1;
  IF v_miss IS NOT NULL THEN RAISE EXCEPTION 'Composición: tareas que faltan o se repiten: %', v_miss; END IF;

  SELECT string_agg(DISTINCT a.res, ', ') INTO v_miss FROM _ct_agregar a
   WHERE NOT EXISTS (SELECT 1 FROM public.resources r WHERE r.catalog_id = v_cat AND r.is_active AND r.code = a.res);
  IF v_miss IS NOT NULL THEN RAISE EXCEPTION 'Composición: faltan insumos: %', v_miss; END IF;

  DELETE FROM public.catalog_task_yields y USING _ct_quitar d, public.master_tasks m, public.resources r
   WHERE m.organization_id IS NULL AND m.is_active AND m.code = d.task AND r.organization_id IS NULL AND r.code = d.res
     AND y.master_task_id = m.id AND y.resource_id = r.id AND y.quantity = d.qty;

  INSERT INTO public.catalog_task_yields (master_task_id, resource_id, quantity)
  SELECT m.id, r.id, a.qty FROM _ct_agregar a
    JOIN public.master_tasks m ON m.organization_id IS NULL AND m.is_active AND m.code = a.task
    JOIN public.resources r ON r.catalog_id = v_cat AND r.code = a.res
   WHERE NOT EXISTS (SELECT 1 FROM public.catalog_task_yields y WHERE y.master_task_id = m.id AND y.resource_id = r.id);

  UPDATE public.master_tasks m SET description = t.d1, specifications = t.s1, daily_yield = t.y1, updated_at = now()
    FROM _ct_txt t
   WHERE m.organization_id IS NULL AND m.is_active AND m.code = t.code AND m.description = t.d0 AND m.specifications = t.s0 AND m.daily_yield = t.y0;

  UPDATE public.resources SET base_cost = 4717, pricing_notes = 'Valor de referencia ObraFlow, enero 2027. Sin flete; verificar con tu proveedor'
   WHERE organization_id IS NULL AND ((code = 'OF-M-ZOC' AND base_cost = 3650) OR (code = 'OF-M-ZMD' AND base_cost = 4500));

  -- Horas de oficial equivalentes por unidad: el insumo vale el 3 % de esa hora. Quedan afuera los gremios,
  -- que ponen sus herramientas, y las tareas que ya llevan «Herramientas menores».
  INSERT INTO public.catalog_task_yields (master_task_id, resource_id, quantity)
  SELECT h.id, (SELECT id FROM public.resources WHERE catalog_id = v_cat AND code = 'OF-M-HMO'), h.horas
    FROM (SELECT m.id, round(sum(y.quantity * r.base_cost * (1 + r.social_charges_pct / 100)) * 9 / m.daily_yield
                 / (SELECT base_cost * (1 + social_charges_pct / 100) FROM public.resources WHERE catalog_id = v_cat AND code = 'OF-MO-OF'), 4) AS horas
            FROM public.master_tasks m
            JOIN public.catalog_task_yields y ON y.master_task_id = m.id
            JOIN public.resources r ON r.id = y.resource_id AND r.code LIKE 'OF-MO-%'
           WHERE m.organization_id IS NULL AND m.is_active AND m.code LIKE 'OF-%' AND m.daily_yield > 0
           GROUP BY m.id, m.daily_yield) h
   WHERE h.horas > 0
     AND NOT EXISTS (SELECT 1 FROM public.catalog_task_yields y JOIN public.resources r ON r.id = y.resource_id
                      WHERE y.master_task_id = h.id AND r.code IN ('OF-M-HME', 'OF-M-HMO'));
END $$;

COMMIT;
