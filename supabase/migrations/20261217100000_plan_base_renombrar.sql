-- Plan Base: la línea base se puede renombrar. Todo lo demás sigue inmutable.
-- La tabla no da UPDATE a authenticated: el único camino es rename_project_baseline.

-- ── 1. Inmutabilidad (amplía la función de 20261215100000) ─────────────────
create or replace function public.planificacion_bloquear_cambios() returns trigger
language plpgsql set search_path to 'public' as $$
declare v_parent_exists boolean;
begin
  if tg_op = 'DELETE' then
    -- Un IF por tabla: PL/pgSQL resuelve old.<columna> al ejecutar cada sentencia.
    if tg_table_name in ('project_baselines', 'progress_entries', 'project_certificates', 'task_progress_entries') then
      v_parent_exists := exists (select 1 from public.projects where id = old.project_id);
    elsif tg_table_name in ('project_baseline_items', 'project_baseline_tasks', 'project_baseline_allocations') then
      v_parent_exists := exists (select 1 from public.project_baselines where id = old.baseline_id);
    else
      v_parent_exists := exists (select 1 from public.project_certificates where id = old.certificate_id);
    end if;
    if v_parent_exists then
      raise exception '% es un registro histórico: no se puede borrar', tg_table_name using errcode = '42501';
    end if;
    return old;
  end if;
  if tg_table_name = 'project_certificates' then
    -- Solo cambian el estado y sus datos de auditoría.
    if (to_jsonb(new) - array['status','approved_at','approved_by','voided_at','voided_by','void_reason'])
       is distinct from (to_jsonb(old) - array['status','approved_at','approved_by','voided_at','voided_by','void_reason'])
       or not ((old.status = 'issued' and new.status in ('approved', 'voided'))
               or (old.status = 'approved' and new.status = 'voided')) then
      raise exception 'Un certificado emitido no se modifica (solo se aprueba o se anula)' using errcode = '42501';
    end if;
    return new;
  end if;
  if tg_table_name = 'project_baselines'
     and (to_jsonb(new) - 'name') is not distinct from (to_jsonb(old) - 'name') then
    -- De una línea base solo cambia el nombre.
    return new;
  end if;
  raise exception '% es un registro histórico: no se puede modificar', tg_table_name using errcode = '42501';
end $$;

-- ── 2. Renombrar ───────────────────────────────────────────────────────────
create or replace function public.rename_project_baseline(p_baseline_id uuid, p_name text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v_org uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  select organization_id into v_org from public.project_baselines where id = p_baseline_id;
  if v_org is null then raise exception 'Línea base inexistente' using errcode = 'P0002'; end if;
  perform public.planificacion_exigir_editor(v_org);
  if length(v_name) not between 1 and 200 then
    raise exception 'El nombre tiene que tener entre 1 y 200 caracteres' using errcode = '22023';
  end if;
  update public.project_baselines set name = v_name where id = p_baseline_id;
end $$;

revoke all on function public.rename_project_baseline(uuid, text) from public, anon;
grant execute on function public.rename_project_baseline(uuid, text) to authenticated;
