-- Funciones SECURITY DEFINER con parámetro de organización que no tienen prueba propia en otro harness,
-- copiadas tal como están en producción (Obra Flow) al 16-dic-2026. Las del motor de precios
-- (approve_supplier_mapping, enqueue_price_import, freeze_budget_prices, invalidate_price_observation,
-- publish_price_observations) ya se prueban contra otra empresa en supabase/tests/precios/05_circuito.sql.
--
-- Origen de cada definición (idéntica a producción salvo finales de línea; ver scripts/db/huellas_funciones_privilegiadas.sql):
--   apply_commercial_rules        migrations_archive/20261026031937_secure_privileged_catalog_mutations.sql
--   clone_master_task_to_org      migrations/20261101000000_baseline_produccion.sql
--   import_global_catalog_to_org  migrations/20261101000000_baseline_produccion.sql
--   get_org_entitlements          migrations_archive/20261031230100_067_fix_get_org_entitlements_membership.sql
-- Si alguna cambia en producción, regenerar este archivo y las huellas.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

CREATE OR REPLACE FUNCTION public.apply_commercial_rules(p_org_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_mm  integer := 0;   -- master_materials actualizados
  v_mat integer := 0;   -- materials actualizados
  v_n   integer;

  -- Macro para no repetir: actualiza master_materials por patrón ILIKE en name
  -- Solo donde conversion_factor IS NULL para no pisar datos existentes.
BEGIN
  -- Only authorized org editors may invoke this RPC directly.
  -- The org-create trigger is an internal trusted invocation.
  IF pg_trigger_depth() = 0
     AND NOT public.is_org_member_with_role(
       p_org_id, ARRAY['owner','admin','editor']::text[]
     ) THEN
    RAISE EXCEPTION 'FORBIDDEN: no permission to update commercial rules for organization %', p_org_id
      USING ERRCODE = '42501';
  END IF;

  -- ── CEMENTO PORTLAND ────────────────────────────────────────────────────────
  -- Cualquier variante: CPN 40, CPN40, Portland, Loma Negra
  UPDATE master_materials SET
    commercial_unit   = COALESCE(commercial_unit,   'bolsa 50 kg'),
    conversion_factor = COALESCE(conversion_factor, 50)
  WHERE organization_id = p_org_id
    AND is_active = true
    AND LOWER(TRIM(name)) SIMILAR TO '(cemento|portland)%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mm := v_mm + v_n;

  UPDATE materials SET
    commercial_unit   = COALESCE(commercial_unit,   'bolsa 50 kg'),
    conversion_factor = COALESCE(conversion_factor, 50)
  WHERE organization_id = p_org_id
    AND LOWER(TRIM(name)) SIMILAR TO '(cemento|portland)%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mat := v_mat + v_n;


  -- ── CAL HIDRÁULICA / HIDRATADA ───────────────────────────────────────────────
  -- Cubre: Cal hidráulica, Cal hidratada, Cal hidraulica en polvo, Cal hidratada en polvo
  -- CF=25 (bolsa 25 kg)
  UPDATE master_materials SET
    commercial_unit   = COALESCE(commercial_unit,   'bolsa 25 kg'),
    conversion_factor = COALESCE(conversion_factor, 25)
  WHERE organization_id = p_org_id
    AND is_active = true
    AND LOWER(name) SIMILAR TO 'cal hidr(á|a)(ulica|atada)%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mm := v_mm + v_n;

  UPDATE materials SET
    commercial_unit   = COALESCE(commercial_unit,   'bolsa 25 kg'),
    conversion_factor = COALESCE(conversion_factor, 25)
  WHERE organization_id = p_org_id
    AND LOWER(name) SIMILAR TO 'cal hidr(á|a)(ulica|atada)%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mat := v_mat + v_n;


  -- ── CAL AÉREA / EN POLVO ────────────────────────────────────────────────────
  -- Cubre: Cal aérea en polvo, cal aerea en polvo
  -- CF=20 (bolsa 20 kg) — distinta a cal hidráulica
  UPDATE master_materials SET
    commercial_unit   = COALESCE(commercial_unit,   'bolsa 20 kg'),
    conversion_factor = COALESCE(conversion_factor, 20)
  WHERE organization_id = p_org_id
    AND is_active = true
    AND LOWER(name) SIMILAR TO 'cal a(é|e)rea%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mm := v_mm + v_n;

  UPDATE materials SET
    commercial_unit   = COALESCE(commercial_unit,   'bolsa 20 kg'),
    conversion_factor = COALESCE(conversion_factor, 20)
  WHERE organization_id = p_org_id
    AND LOWER(name) SIMILAR TO 'cal a(é|e)rea%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mat := v_mat + v_n;


  -- ── YESO DE CONSTRUCCIÓN ────────────────────────────────────────────────────
  UPDATE master_materials SET
    commercial_unit   = COALESCE(commercial_unit,   'bolsa 40 kg'),
    conversion_factor = COALESCE(conversion_factor, 40)
  WHERE organization_id = p_org_id
    AND is_active = true
    AND LOWER(TRIM(name)) LIKE 'yeso%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mm := v_mm + v_n;

  UPDATE materials SET
    commercial_unit   = COALESCE(commercial_unit,   'bolsa 40 kg'),
    conversion_factor = COALESCE(conversion_factor, 40)
  WHERE organization_id = p_org_id
    AND LOWER(TRIM(name)) LIKE 'yeso%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mat := v_mat + v_n;


  -- ── ADHESIVO PARA CERÁMICOS ──────────────────────────────────────────────────
  UPDATE master_materials SET
    commercial_unit   = COALESCE(commercial_unit,   'bolsa 25 kg'),
    conversion_factor = COALESCE(conversion_factor, 25)
  WHERE organization_id = p_org_id
    AND is_active = true
    AND LOWER(TRIM(name)) SIMILAR TO 'adhesivo%cer(á|a)mic%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mm := v_mm + v_n;

  UPDATE materials SET
    commercial_unit   = COALESCE(commercial_unit,   'bolsa 25 kg'),
    conversion_factor = COALESCE(conversion_factor, 25)
  WHERE organization_id = p_org_id
    AND LOWER(TRIM(name)) SIMILAR TO 'adhesivo%cer(á|a)mic%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mat := v_mat + v_n;


  -- ── GROUT DE NIVELACIÓN ──────────────────────────────────────────────────────
  UPDATE master_materials SET
    commercial_unit   = COALESCE(commercial_unit,   'bolsa 25 kg'),
    conversion_factor = COALESCE(conversion_factor, 25)
  WHERE organization_id = p_org_id
    AND is_active = true
    AND LOWER(TRIM(name)) LIKE 'grout%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mm := v_mm + v_n;

  UPDATE materials SET
    commercial_unit   = COALESCE(commercial_unit,   'bolsa 25 kg'),
    conversion_factor = COALESCE(conversion_factor, 25)
  WHERE organization_id = p_org_id
    AND LOWER(TRIM(name)) LIKE 'grout%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mat := v_mat + v_n;


  -- ── PINTURA LÁTEX (interior y exterior) ──────────────────────────────────────
  UPDATE master_materials SET
    commercial_unit   = COALESCE(commercial_unit,   'balde 20 lt'),
    conversion_factor = COALESCE(conversion_factor, 20)
  WHERE organization_id = p_org_id
    AND is_active = true
    AND LOWER(TRIM(name)) SIMILAR TO 'pintura l(á|a)tex%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mm := v_mm + v_n;

  UPDATE materials SET
    commercial_unit   = COALESCE(commercial_unit,   'balde 20 lt'),
    conversion_factor = COALESCE(conversion_factor, 20)
  WHERE organization_id = p_org_id
    AND LOWER(TRIM(name)) SIMILAR TO 'pintura l(á|a)tex%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mat := v_mat + v_n;


  -- ── FIJADOR DE PAREDES ───────────────────────────────────────────────────────
  UPDATE master_materials SET
    commercial_unit   = COALESCE(commercial_unit,   'balde 20 lt'),
    conversion_factor = COALESCE(conversion_factor, 20)
  WHERE organization_id = p_org_id
    AND is_active = true
    AND LOWER(TRIM(name)) LIKE 'fijador%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mm := v_mm + v_n;

  UPDATE materials SET
    commercial_unit   = COALESCE(commercial_unit,   'balde 20 lt'),
    conversion_factor = COALESCE(conversion_factor, 20)
  WHERE organization_id = p_org_id
    AND LOWER(TRIM(name)) LIKE 'fijador%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mat := v_mat + v_n;


  -- ── ENDUIDO PLÁSTICO ─────────────────────────────────────────────────────────
  UPDATE master_materials SET
    commercial_unit   = COALESCE(commercial_unit,   'balde 30 kg'),
    conversion_factor = COALESCE(conversion_factor, 30)
  WHERE organization_id = p_org_id
    AND is_active = true
    AND LOWER(TRIM(name)) LIKE 'enduido%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mm := v_mm + v_n;

  UPDATE materials SET
    commercial_unit   = COALESCE(commercial_unit,   'balde 30 kg'),
    conversion_factor = COALESCE(conversion_factor, 30)
  WHERE organization_id = p_org_id
    AND LOWER(TRIM(name)) LIKE 'enduido%'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mat := v_mat + v_n;


  -- ── CAÑO PVC ─────────────────────────────────────────────────────────────────
  -- Vendido en varillas de 3 m. CF=3 (1 caño = 3 m técnicos).
  -- Cubre: Caño PVC 110 mm, Caño PVC 63 mm, Caño PVC 50 mm, etc.
  UPDATE master_materials SET
    commercial_unit   = COALESCE(commercial_unit,   'caño 3 m'),
    conversion_factor = COALESCE(conversion_factor, 3)
  WHERE organization_id = p_org_id
    AND is_active = true
    AND LOWER(TRIM(name)) SIMILAR TO 'ca(ñ|n)o pvc%'
    AND unit = 'm'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mm := v_mm + v_n;

  UPDATE materials SET
    commercial_unit   = COALESCE(commercial_unit,   'caño 3 m'),
    conversion_factor = COALESCE(conversion_factor, 3)
  WHERE organization_id = p_org_id
    AND LOWER(TRIM(name)) SIMILAR TO 'ca(ñ|n)o pvc%'
    AND unit = 'm'
    AND (commercial_unit IS NULL OR conversion_factor IS NULL);
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mat := v_mat + v_n;


  -- ── HIERRO / ACERO (solo commercial_unit — sin CF numérico) ─────────────────
  -- El peso por barra varía por diámetro: no hay un CF único correcto.
  -- Se registra commercial_unit como referencia informativa sin conversion_factor,
  -- así purchaseQty queda NULL y el usuario decide la cantidad de barras manualmente.
  UPDATE master_materials SET
    commercial_unit = COALESCE(commercial_unit, 'barra 12 m')
  WHERE organization_id = p_org_id
    AND is_active = true
    AND LOWER(TRIM(name)) SIMILAR TO '(hierro|acero|barra|varilla)(.*)(nervado|liso|adn|ado|\ø|\d+\s*mm)%'
    AND unit = 'kg'
    AND commercial_unit IS NULL;
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mm := v_mm + v_n;

  UPDATE materials SET
    commercial_unit = COALESCE(commercial_unit, 'barra 12 m')
  WHERE organization_id = p_org_id
    AND LOWER(TRIM(name)) SIMILAR TO '(hierro|acero|barra|varilla)(.*)(nervado|liso|adn|ado|\ø|\d+\s*mm)%'
    AND unit = 'kg'
    AND commercial_unit IS NULL;
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mat := v_mat + v_n;


  -- ── ARENA / ÁRIDOS (m3 → sin conversión necesaria) ──────────────────────────
  -- Unidad técnica = unidad comercial = m3. No se asigna CF.
  -- Solo registrar commercial_unit='m3' para coherencia de display.
  UPDATE master_materials SET
    commercial_unit = COALESCE(commercial_unit, 'm³')
  WHERE organization_id = p_org_id
    AND is_active = true
    AND LOWER(TRIM(name)) SIMILAR TO '(arena|árido|arido|piedra|tosca|canto rodado|pedregullo)%'
    AND unit IN ('m3', 'm³')
    AND commercial_unit IS NULL;
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mm := v_mm + v_n;

  UPDATE materials SET
    commercial_unit = COALESCE(commercial_unit, 'm³')
  WHERE organization_id = p_org_id
    AND LOWER(TRIM(name)) SIMILAR TO '(arena|árido|arido|piedra|tosca|canto rodado|pedregullo)%'
    AND unit IN ('m3', 'm³')
    AND commercial_unit IS NULL;
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mat := v_mat + v_n;


  -- ── HORMIGÓN ELABORADO (m3 → sin conversión) ─────────────────────────────────
  UPDATE master_materials SET
    commercial_unit = COALESCE(commercial_unit, 'm³')
  WHERE organization_id = p_org_id
    AND is_active = true
    AND LOWER(TRIM(name)) SIMILAR TO 'hormig(ó|o)n%'
    AND unit IN ('m3', 'm³')
    AND commercial_unit IS NULL;
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mm := v_mm + v_n;

  UPDATE materials SET
    commercial_unit = COALESCE(commercial_unit, 'm³')
  WHERE organization_id = p_org_id
    AND LOWER(TRIM(name)) SIMILAR TO 'hormig(ó|o)n%'
    AND unit IN ('m3', 'm³')
    AND commercial_unit IS NULL;
  GET DIAGNOSTICS v_n = ROW_COUNT; v_mat := v_mat + v_n;


  RETURN jsonb_build_object(
    'master_materials_updated', v_mm,
    'materials_updated',        v_mat,
    'total_updated',            v_mm + v_mat,
    'org_id',                   p_org_id,
    'run_at',                   now()
  );
END;
$function$;

CREATE OR REPLACE FUNCTION "public"."clone_master_task_to_org"("p_master_task_id" "uuid", "p_organization_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  -- Auth
  v_user_id        uuid := auth.uid();
  v_member_role    text;

  -- Task origen
  v_source_task    master_tasks%ROWTYPE;

  -- Resultado
  v_new_task_id    uuid;

  -- Catálogo privado
  v_catalog_id     uuid;

  -- Loop de yields
  v_yield          record;
  v_local_res_id   uuid;

  -- Advisory lock keys (hashtext devuelve int4, compatible con la firma (int4, int4))
  v_lock_key1      int4;
  v_lock_key2      int4;

BEGIN

  -- ── Paso 1: Validar sesión activa ─────────────────────────
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No autenticado: auth.uid() es null';
  END IF;

  -- ── Paso 2: Validar membresía y rol ───────────────────────
  SELECT role
  INTO   v_member_role
  FROM   organization_members
  WHERE  user_id         = v_user_id
    AND  organization_id = p_organization_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'El usuario no pertenece a la organización %', p_organization_id;
  END IF;

  IF v_member_role NOT IN ('owner', 'admin', 'editor') THEN
    RAISE EXCEPTION 'Rol insuficiente: % no puede clonar APUs (requiere owner/admin/editor)', v_member_role;
  END IF;

  -- ── Paso 3: Validar APU origen ────────────────────────────
  SELECT *
  INTO   v_source_task
  FROM   master_tasks
  WHERE  id              = p_master_task_id
    AND  organization_id IS NULL;   -- debe ser global

  IF NOT FOUND THEN
    RAISE EXCEPTION 'APU no encontrado o no es global: %', p_master_task_id;
  END IF;

  -- ── Paso 4: Advisory lock transaccional ───────────────────
  -- Evita que dos sesiones creen el mismo clon en paralelo.
  -- pg_advisory_xact_lock(int4, int4) se libera al terminar la transacción.
  -- hashtext mapea cada UUID a int4 con distribución uniforme.
  v_lock_key1 := hashtext(p_organization_id::text);
  v_lock_key2 := hashtext(p_master_task_id::text);
  PERFORM pg_advisory_xact_lock(v_lock_key1, v_lock_key2);

  -- ── Paso 5: Idempotencia — buscar clon existente ──────────
  -- Criterio: misma org + code + name (sin catalog_id en master_tasks)
  SELECT id
  INTO   v_new_task_id
  FROM   master_tasks
  WHERE  organization_id = p_organization_id
    AND  code            = v_source_task.code
    AND  name            = v_source_task.name
  LIMIT  1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'task_id', v_new_task_id,
      'created', false,
      'message', 'APU ya clonado en esta organización — se devuelve el existente'
    );
  END IF;

  -- ── Paso 6: Obtener o crear catálogo privado ──────────────
  SELECT id
  INTO   v_catalog_id
  FROM   catalogs
  WHERE  organization_id = p_organization_id
    AND  type            = 'private'
  LIMIT  1;

  IF NOT FOUND THEN
    INSERT INTO catalogs (name, type, organization_id, is_active)
    VALUES ('Catálogo Privado', 'private', p_organization_id, true)
    RETURNING id INTO v_catalog_id;
  END IF;

  -- ── Paso 7: Clonar la master_task ─────────────────────────
  INSERT INTO master_tasks (
    organization_id,
    code,
    name,
    unit,
    category,
    description,
    daily_yield,
    fixed_cost,
    fixed_cost_description,
    specifications,
    tags,
    is_active
  )
  VALUES (
    p_organization_id,
    v_source_task.code,
    v_source_task.name,
    v_source_task.unit,
    v_source_task.category,
    v_source_task.description,
    v_source_task.daily_yield,
    v_source_task.fixed_cost,
    v_source_task.fixed_cost_description,
    v_source_task.specifications,
    coalesce(v_source_task.tags, '[]'::jsonb),
    true
  )
  RETURNING id INTO v_new_task_id;

  -- ── Paso 8: Clonar resources + yields ─────────────────────
  -- Itera sobre cada recurso que compone el APU global.
  FOR v_yield IN
    SELECT
      cty.quantity,
      r.code,
      r.name,
      r.unit,
      r.base_cost,
      r.type,
      r.category_name,
      r.social_charges_pct
    FROM catalog_task_yields cty
    JOIN resources r ON r.id = cty.resource_id
    WHERE cty.master_task_id = p_master_task_id
  LOOP

    -- ¿Ya existe una copia local de este resource para la org?
    SELECT id
    INTO   v_local_res_id
    FROM   resources
    WHERE  organization_id = p_organization_id
      AND  code            = v_yield.code
    LIMIT  1;

    IF NOT FOUND THEN
      -- Crear copia local del resource en el catálogo privado
      INSERT INTO resources (
        catalog_id,
        organization_id,
        code,
        name,
        unit,
        base_cost,
        type,
        category_name,
        social_charges_pct,
        is_active
      )
      VALUES (
        v_catalog_id,
        p_organization_id,
        v_yield.code,
        v_yield.name,
        v_yield.unit,
        v_yield.base_cost,
        v_yield.type,
        v_yield.category_name,
        v_yield.social_charges_pct,
        true
      )
      RETURNING id INTO v_local_res_id;
    END IF;

    -- Insertar yield del APU clonado
    INSERT INTO catalog_task_yields (master_task_id, resource_id, quantity)
    VALUES (v_new_task_id, v_local_res_id, v_yield.quantity);

  END LOOP;

  -- ── Resultado ─────────────────────────────────────────────
  RETURN jsonb_build_object(
    'task_id', v_new_task_id,
    'created', true,
    'message', 'APU clonado exitosamente'
  );

END;
$$;

CREATE OR REPLACE FUNCTION "public"."import_global_catalog_to_org"("p_organization_id" "uuid", "p_mode" "text" DEFAULT 'full'::"text", "p_categories" "text"[] DEFAULT NULL::"text"[], "p_master_task_codes" "text"[] DEFAULT NULL::"text"[], "p_resource_codes" "text"[] DEFAULT NULL::"text"[], "p_price_strategy" "text" DEFAULT 'missing_only'::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  DECLARE
    v_user_id           uuid    := auth.uid();
    v_member_role       text;
    v_catalog_id        uuid;         -- catálogo privado de la org
    v_global_catalog_id uuid;         -- catálogo global (org IS NULL)
    v_task              record;
    v_new_task_id       uuid;
    v_yield             record;
    v_local_res_id      uuid;
    v_row_count         int;
    v_tasks_created     int     := 0;
    v_tasks_skipped     int     := 0;
    v_resources_created int     := 0;
    v_resources_updated int     := 0;
    v_resources_skipped int     := 0;
  BEGIN

    -- ── Autenticación ─────────────────────────────────────────────────────────
    IF v_user_id IS NULL THEN
      RAISE EXCEPTION 'No autenticado: auth.uid() es null';
    END IF;

    SELECT role INTO v_member_role
    FROM   organization_members
    WHERE  user_id = v_user_id AND organization_id = p_organization_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'El usuario no pertenece a la organización %', p_organization_id;
    END IF;

    IF v_member_role NOT IN ('owner', 'admin', 'editor') THEN
      RAISE EXCEPTION 'Rol insuficiente: % (requiere owner/admin/editor)', v_member_role;
    END IF;

    -- ── Validar parámetros ────────────────────────────────────────────────────
    IF p_mode NOT IN ('full', 'category', 'selection', 'prices_only') THEN
      RAISE EXCEPTION 'p_mode inválido: %', p_mode;
    END IF;

    IF p_price_strategy NOT IN ('missing_only', 'zero_only', 'overwrite_all', 'skip_prices') THEN
      RAISE EXCEPTION 'p_price_strategy inválido: %', p_price_strategy;
    END IF;

    -- ── Catálogo global ───────────────────────────────────────────────────────
    SELECT id INTO v_global_catalog_id
    FROM   catalogs
    WHERE  organization_id IS NULL AND type = 'global'
    LIMIT  1;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'No existe catálogo global. Ejecutar seed primero.';
    END IF;

    -- ── Catálogo privado (get or create) ──────────────────────────────────────
    SELECT id INTO v_catalog_id
    FROM   catalogs
    WHERE  organization_id = p_organization_id AND type = 'private'
    LIMIT  1;

    IF NOT FOUND THEN
      INSERT INTO catalogs (name, type, organization_id, is_active)
      VALUES ('Catálogo Privado', 'private', p_organization_id, true)
      RETURNING id INTO v_catalog_id;
    END IF;

    -- ══════════════════════════════════════════════════════════════════════════
    -- MODO prices_only: solo actualiza precios de recursos privados existentes
    -- ══════════════════════════════════════════════════════════════════════════
    IF p_mode = 'prices_only' THEN

      IF p_price_strategy = 'skip_prices' THEN
        RETURN jsonb_build_object(
          'mode', p_mode, 'price_strategy', p_price_strategy,
          'tasks_created', 0, 'tasks_skipped', 0,
          'resources_created', 0, 'resources_updated', 0, 'resources_skipped', 0
        );
      END IF;

      FOR v_yield IN
        SELECT r.code, r.base_cost
        FROM   resources r
        WHERE  r.organization_id IS NULL
          AND  r.catalog_id = v_global_catalog_id
          AND  r.is_active  = true
          AND  (p_resource_codes IS NULL OR r.code = ANY(p_resource_codes))
      LOOP
        -- En prices_only, 'missing_only' se trata igual que 'zero_only'
        -- (no hay creación, así que "solo nuevos" equivale a "solo los que tienen precio 0")
        UPDATE resources
        SET    base_cost = v_yield.base_cost
        WHERE  organization_id = p_organization_id
          AND  catalog_id      = v_catalog_id
          AND  code            = v_yield.code
          AND  CASE
                 WHEN p_price_strategy IN ('missing_only', 'zero_only') THEN base_cost = 0
                 WHEN p_price_strategy = 'overwrite_all'                THEN true
                 ELSE false
               END;

        GET DIAGNOSTICS v_row_count = ROW_COUNT;
        IF v_row_count > 0 THEN v_resources_updated := v_resources_updated + 1;
        ELSE                    v_resources_skipped := v_resources_skipped + 1;
        END IF;
      END LOOP;

      RETURN jsonb_build_object(
        'mode', p_mode, 'price_strategy', p_price_strategy,
        'tasks_created', 0, 'tasks_skipped', 0,
        'resources_created', 0,
        'resources_updated', v_resources_updated,
        'resources_skipped', v_resources_skipped
      );
    END IF;

    -- ══════════════════════════════════════════════════════════════════════════
    -- MODOS full / category / selection
    -- ══════════════════════════════════════════════════════════════════════════
    FOR v_task IN
      SELECT mt.*
      FROM   master_tasks mt
      WHERE  mt.organization_id IS NULL
        AND  mt.is_active = true
        AND  CASE
               WHEN p_mode = 'full'      THEN true
               WHEN p_mode = 'category'  THEN (p_categories         IS NOT NULL AND mt.category = ANY(p_categories))
               WHEN p_mode = 'selection' THEN (p_master_task_codes  IS NOT NULL AND mt.code     = ANY(p_master_task_codes))
               ELSE false
             END
      ORDER BY mt.name
    LOOP

      -- Idempotencia por code
      IF EXISTS (
        SELECT 1 FROM master_tasks
        WHERE  organization_id = p_organization_id AND code = v_task.code
      ) THEN
        v_tasks_skipped := v_tasks_skipped + 1;
        CONTINUE;
      END IF;

      -- Crear master_task privada
      INSERT INTO master_tasks (
        organization_id, code, name, unit, category, description,
        daily_yield, fixed_cost, fixed_cost_description,
        specifications, tags, is_active
      ) VALUES (
        p_organization_id,
        v_task.code, v_task.name, v_task.unit, v_task.category, v_task.description,
        v_task.daily_yield, v_task.fixed_cost, v_task.fixed_cost_description,
        v_task.specifications, COALESCE(v_task.tags, '[]'::jsonb), true
      ) RETURNING id INTO v_new_task_id;

      v_tasks_created := v_tasks_created + 1;

      -- Iterar composition del APU global (catalog_task_yields + resources)
      FOR v_yield IN
        SELECT cty.quantity,
               r.code, r.name, r.unit, r.base_cost,
               r.type, r.category_name, r.social_charges_pct
        FROM   catalog_task_yields cty
        JOIN   resources r ON r.id = cty.resource_id
        WHERE  cty.master_task_id = v_task.id
      LOOP

        -- Intentar crear recurso privado (idempotente por catalog_id + code)
        INSERT INTO resources (
          catalog_id, organization_id, code, name, unit,
          base_cost, type, category_name, social_charges_pct, is_active
        ) VALUES (
          v_catalog_id, p_organization_id,
          v_yield.code, v_yield.name, v_yield.unit,
          CASE WHEN p_price_strategy = 'skip_prices' THEN 0 ELSE v_yield.base_cost END,
          v_yield.type, v_yield.category_name, v_yield.social_charges_pct, true
        ) ON CONFLICT (catalog_id, code) DO NOTHING;

        GET DIAGNOSTICS v_row_count = ROW_COUNT;

        -- Obtener id (recién creado o pre-existente)
        SELECT id INTO v_local_res_id
        FROM   resources
        WHERE  catalog_id = v_catalog_id AND code = v_yield.code;

        IF v_row_count > 0 THEN
          -- Recién creado — precio ya aplicado en INSERT
          v_resources_created := v_resources_created + 1;
        ELSE
          -- Pre-existente — aplicar estrategia de actualización
          UPDATE resources
          SET    base_cost = v_yield.base_cost
          WHERE  id = v_local_res_id
            AND  CASE
                   WHEN p_price_strategy = 'zero_only'     THEN base_cost = 0
                   WHEN p_price_strategy = 'overwrite_all' THEN true
                   ELSE false   -- missing_only + skip_prices: nunca actualizar existentes
                 END;

          GET DIAGNOSTICS v_row_count = ROW_COUNT;
          IF v_row_count > 0 THEN v_resources_updated := v_resources_updated + 1;
          ELSE                    v_resources_skipped := v_resources_skipped + 1;
          END IF;
        END IF;

        -- Vincular APU privado → recurso privado
        INSERT INTO catalog_task_yields (master_task_id, resource_id, quantity)
        VALUES (v_new_task_id, v_local_res_id, v_yield.quantity)
        ON CONFLICT (master_task_id, resource_id) DO NOTHING;

      END LOOP;
    END LOOP;

    RETURN jsonb_build_object(
      'mode',               p_mode,
      'price_strategy',     p_price_strategy,
      'tasks_created',      v_tasks_created,
      'tasks_skipped',      v_tasks_skipped,
      'resources_created',  v_resources_created,
      'resources_updated',  v_resources_updated,
      'resources_skipped',  v_resources_skipped
    );

  EXCEPTION WHEN OTHERS THEN
    RAISE;
  END;
  $$;

CREATE OR REPLACE FUNCTION public.get_org_entitlements(p_org_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_object_agg(
    pe.feature_key,
    CASE pe.feature_type
      WHEN 'boolean' THEN to_jsonb(COALESCE(pe.bool_value, false))
      WHEN 'numeric' THEN to_jsonb(COALESCE(pe.numeric_value, 0))
    END
  )
  FROM public.organization_subscriptions os
  JOIN public.plan_entitlements pe ON pe.plan_id = os.plan_id
  WHERE os.organization_id = p_org_id
    AND os.status IN ('trialing', 'active')
    AND public.is_org_member(p_org_id);
$function$;

REVOKE EXECUTE ON FUNCTION public.get_org_entitlements(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_org_entitlements(uuid) TO authenticated;

-- Permisos como en producción: authenticated ejecuta, anon y PUBLIC no.
do $$ declare f text; begin
  foreach f in array array[
    'public.apply_commercial_rules(text)',
    'public.clone_master_task_to_org(uuid,uuid)',
    'public.import_global_catalog_to_org(uuid,text,text[],text[],text[],text)',
    'public.get_org_entitlements(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
