-- Copiar varias APU del catálogo general a la vez ya no choca cuando comparten insumos.
-- Cambia solo el bloqueo de clone_master_task_to_org: era por empresa y APU, pasa a ser por empresa.
-- No toca datos, permisos ni el resto de la función.
-- Rollback: supabase/rollback/20270103100000_revertir_copia_apu_simultanea.sql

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

  -- ── Paso 4: Una copia por vez en cada empresa ─────────────
  -- Dos APU distintas pueden compartir insumos: si se copian a la vez, las dos intentan crear
  -- el mismo recurso (o el catálogo privado) y una falla. Se libera al terminar la transacción.
  PERFORM pg_advisory_xact_lock(hashtext('clone_master_task_to_org'), hashtext(p_organization_id::text));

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
