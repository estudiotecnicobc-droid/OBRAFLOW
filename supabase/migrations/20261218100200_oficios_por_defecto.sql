-- Oficios por defecto para cada empresa nueva.
-- Las cuatro categorías de la UOCRA (CCT 76/75, Zona A, diciembre 2026, acta del 15/12/2026) con cargas
-- sociales según la planilla de incidencia (src/features/labor-cost/laborCost.ts), más los gremios que usa el
-- Catálogo ObraFlow, con el mismo nombre que sus análisis de precio (la importación de APU busca el oficio por
-- nombre) y la tarifa de gremio sin cargas del catálogo.
-- También carga los oficios a las empresas existentes que todavía no tienen ninguno.
-- Idempotente: no repite un oficio que la empresa ya tenga por código o por nombre.

CREATE OR REPLACE FUNCTION public.seed_default_labor_categories(p_org_id text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_count integer;
BEGIN
  INSERT INTO public.labor_categories (id, organization_id, code, role, basic_hourly_rate, social_charges_percent, insurance_percent, description, family)
  SELECT gen_random_uuid()::text, p_org_id, d.code, d.role, d.rate, d.charges, 0, d.descr, 'MANO DE OBRA'
  FROM (VALUES
    ('OF-MO-OE',  'Oficial Especializado',                 7985, 116.41, 'UOCRA CCT 76/75, Zona A, dic-2026'),
    ('OF-MO-OF',  'Oficial',                               6831, 116.44, 'UOCRA CCT 76/75, Zona A, dic-2026'),
    ('OF-MO-MO',  'Medio oficial',                         6312, 116.45, 'UOCRA CCT 76/75, Zona A, dic-2026'),
    ('OF-MO-AY',  'Ayudante',                              5810, 116.47, 'UOCRA CCT 76/75, Zona A, dic-2026'),
    ('OF-MO-AYH', 'Ayudante de hormigón',                  5810, 116.47, 'UOCRA CCT 76/75 (ayudante), Zona A, dic-2026'),
    ('OF-GR-PIN', 'Pintor',                               11000,   0,    'Tarifa de gremio por hora, sin cargas'),
    ('OF-GR-GAS', 'Gasista matriculado',                  16000,   0,    'Tarifa de gremio por hora, sin cargas'),
    ('OF-GR-ELE', 'Electricista matriculado',             15000,   0,    'Tarifa de gremio por hora, sin cargas'),
    ('OF-GR-DUR', 'Colocador de placa de yeso (durlero)', 12000,   0,    'Tarifa de gremio por hora, sin cargas'),
    ('OF-GR-SAN', 'Plomero sanitarista',                  14000,   0,    'Tarifa de gremio por hora, sin cargas'),
    ('OF-GR-AYU', 'Ayudante de gremio',                    7500,   0,    'Tarifa de gremio por hora, sin cargas'),
    ('OF-GR-CAR', 'Carpintero',                           12000,   0,    'Tarifa de gremio por hora, sin cargas'),
    ('OF-GR-COL', 'Colocador de pisos y revestimientos',  12000,   0,    'Tarifa de gremio por hora, sin cargas'),
    ('OF-GR-HER', 'Herrero',                              12000,   0,    'Tarifa de gremio por hora, sin cargas'),
    ('OF-GR-TEC', 'Techista e impermeabilizador',         12000,   0,    'Tarifa de gremio por hora, sin cargas'),
    ('OF-GR-VID', 'Vidriero',                             11000,   0,    'Tarifa de gremio por hora, sin cargas'),
    ('OF-GR-AAC', 'Técnico en refrigeración',             16000,   0,    'Tarifa de gremio por hora, sin cargas')
  ) AS d(code, role, rate, charges, descr)
  WHERE NOT EXISTS (
    SELECT 1 FROM public.labor_categories lc
    WHERE lc.organization_id = p_org_id
      AND (lc.code = d.code OR lower(trim(lc.role)) = lower(trim(d.role)))
  );
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.seed_default_labor_categories(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.trg_fn_new_org_labor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM public.seed_default_labor_categories(NEW.id::text);
  RETURN NEW;
EXCEPTION
  -- Igual que trg_new_org_seed: un error al sembrar no puede impedir el alta de la empresa.
  WHEN OTHERS THEN
    RAISE WARNING '[trg_new_org_labor] Error al sembrar oficios para org %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.trg_fn_new_org_labor() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_new_org_labor ON public.organizations;
CREATE TRIGGER trg_new_org_labor
AFTER INSERT ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.trg_fn_new_org_labor();

-- Empresas existentes sin ningún oficio.
DO $$
DECLARE
  v_orgs integer := 0;
  r record;
BEGIN
  FOR r IN
    SELECT o.id::text AS org_id FROM public.organizations o
    WHERE NOT EXISTS (SELECT 1 FROM public.labor_categories lc WHERE lc.organization_id = o.id::text)
  LOOP
    PERFORM public.seed_default_labor_categories(r.org_id);
    v_orgs := v_orgs + 1;
  END LOOP;
  RAISE NOTICE '[oficios por defecto] cargados en % empresas sin oficios', v_orgs;
END $$;
