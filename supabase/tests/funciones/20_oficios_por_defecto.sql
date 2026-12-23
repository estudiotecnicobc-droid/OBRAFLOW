-- Oficios por defecto al crear una empresa (migración 20261218100200).
-- Una empresa con oficios y otra sin oficios, creadas antes de la migración.
INSERT INTO public.organizations (id, name) VALUES ('0a000000-0000-4000-8000-000000000001', 'Existente sin oficios');
INSERT INTO public.organizations (id, name) VALUES ('0a000000-0000-4000-8000-000000000002', 'Existente con oficios');
DELETE FROM public.labor_categories WHERE organization_id IN ('0a000000-0000-4000-8000-000000000001', '0a000000-0000-4000-8000-000000000002');
INSERT INTO public.labor_categories (id, organization_id, role) VALUES (gen_random_uuid()::text, '0a000000-0000-4000-8000-000000000002', 'Capataz');

\ir ../../migrations/20261218100200_oficios_por_defecto.sql

DO $$
DECLARE v_n integer;
BEGIN
  SELECT count(*) INTO v_n FROM public.labor_categories WHERE organization_id = '0a000000-0000-4000-8000-000000000001';
  IF v_n <> 17 THEN RAISE EXCEPTION 'oficios por defecto: la empresa existente sin oficios tiene %, se esperaban 17', v_n; END IF;
  SELECT count(*) INTO v_n FROM public.labor_categories WHERE organization_id = '0a000000-0000-4000-8000-000000000002';
  IF v_n <> 1 THEN RAISE EXCEPTION 'oficios por defecto: tocó una empresa que ya tenía oficios (% oficios)', v_n; END IF;
END $$;

DO $$
DECLARE
  v_org uuid := gen_random_uuid();
  v_n integer;
BEGIN
  INSERT INTO public.organizations (id, name) VALUES (v_org, 'Empresa nueva de prueba');

  SELECT count(*) INTO v_n FROM public.labor_categories WHERE organization_id = v_org::text;
  IF v_n <> 17 THEN RAISE EXCEPTION 'oficios por defecto: se esperaban 17, hay %', v_n; END IF;

  PERFORM 1 FROM public.labor_categories
   WHERE organization_id = v_org::text AND role = 'Oficial' AND basic_hourly_rate = 6831 AND social_charges_percent = 116.44 AND insurance_percent = 0;
  IF NOT FOUND THEN RAISE EXCEPTION 'oficios por defecto: Oficial sin el valor UOCRA dic-2026'; END IF;

  -- Idempotente: volver a sembrar no duplica.
  IF public.seed_default_labor_categories(v_org::text) <> 0 THEN RAISE EXCEPTION 'oficios por defecto: duplicó al resembrar'; END IF;

  -- Respeta lo que la empresa ya tiene por nombre (sin distinguir mayúsculas).
  DELETE FROM public.labor_categories WHERE organization_id = v_org::text AND code = 'OF-GR-PIN';
  INSERT INTO public.labor_categories (id, organization_id, role) VALUES (gen_random_uuid()::text, v_org::text, 'PINTOR');
  IF public.seed_default_labor_categories(v_org::text) <> 0 THEN RAISE EXCEPTION 'oficios por defecto: no respetó un oficio con el mismo nombre'; END IF;
END $$;

-- Ni authenticated ni anon pueden llamar a las funciones.
DO $$
BEGIN
  IF has_function_privilege('authenticated', 'public.seed_default_labor_categories(text)', 'EXECUTE')
     OR has_function_privilege('anon', 'public.seed_default_labor_categories(text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.trg_fn_new_org_labor()', 'EXECUTE') THEN
    RAISE EXCEPTION 'oficios por defecto: funciones ejecutables por clientes';
  END IF;
END $$;

\echo 'oficios por defecto: OK'
