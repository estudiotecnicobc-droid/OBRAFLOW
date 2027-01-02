-- Elevador de placas en el Catálogo ObraFlow. Es opcional: ningún APU lo usa.
-- Alquiler por día publicado por Presto Tools y Máquinas Wilde, consultado el 2-ene-2027.
DO $$
DECLARE v_cat uuid;
BEGIN
  SELECT catalog_id INTO STRICT v_cat FROM public.resources
   WHERE organization_id IS NULL AND code = 'OF-E-MAR' AND is_active;

  INSERT INTO public.resources (catalog_id, organization_id, code, name, unit, type, base_cost, pricing_notes, commercial_unit, conversion_factor, is_active)
  SELECT v_cat, NULL, 'OF-E-ELP', 'Alquiler de elevador de placas (por día)', 'u', 'SUBCONTRACT', 30000,
         'Referencia web, enero 2027: Presto Tools y Máquinas Wilde. Sin flete.', 'u', 1, true
   WHERE NOT EXISTS (SELECT 1 FROM public.resources WHERE catalog_id = v_cat AND code = 'OF-E-ELP');
END $$;
