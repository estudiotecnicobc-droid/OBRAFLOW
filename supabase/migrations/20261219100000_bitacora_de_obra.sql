-- Bitácora de obra: entradas fechadas (nota, demora, visita o inspección, recepción, incidente)
-- con fotos, escritas por la gente de la obra.
--
--  * Historia inmutable: una entrada no se edita ni se borra; se corrige con otra entrada que la
--    reemplaza (supersedes_entry_id + motivo), igual que las mediciones de avance.
--  * Escritura solo por record_obra_log_entry (SECURITY DEFINER): valida empresa, rol, fecha,
--    tarea y fotos. El cliente solo lee, y solo lo de su empresa (RLS).
--  * Fotos en el bucket privado obra-log, en <organización>/<obra>/<archivo>. Se suben antes de
--    guardar la entrada; una foto que no quedó en ninguna entrada la puede borrar quien la subió.
--  * Fecha y hora las pone el servidor (created_at); la fecha de la entrada no puede ser futura.

create table public.obra_log_entries (
  id                  uuid primary key default gen_random_uuid(),
  organization_id     uuid not null,
  project_id          uuid not null,
  entry_date          date not null,
  kind                text not null check (kind in ('note', 'delay', 'visit', 'reception', 'incident')),
  body                text not null check (length(btrim(body)) between 1 and 4000),
  delay_reason        text check (delay_reason in ('rain', 'material', 'labor', 'permit', 'client', 'other')),
  lost_days           numeric(5,1) check (lost_days > 0 and lost_days <= 365),
  task_id             uuid,  -- sin FK: la entrada sobrevive si la tarea se reorganiza
  task_name           text,
  photo_paths         text[] not null default '{}' check (cardinality(photo_paths) <= 6),
  supersedes_entry_id uuid,
  correction_reason   text,
  created_by          uuid default auth.uid(),
  author_name         text,
  created_at          timestamptz not null default now(),
  unique (id, organization_id),
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete cascade,
  foreign key (supersedes_entry_id, organization_id) references public.obra_log_entries (id, organization_id) on delete cascade,
  check ((supersedes_entry_id is null) = (correction_reason is null)),
  check (kind = 'delay' or (delay_reason is null and lost_days is null))
);
create index obra_log_entries_project_idx on public.obra_log_entries (project_id, entry_date desc, created_at desc);
create unique index obra_log_entries_una_correccion on public.obra_log_entries (supersedes_entry_id) where supersedes_entry_id is not null;
comment on table public.obra_log_entries is
  'Bitácora de obra. Inmutable: las correcciones son entradas nuevas con supersedes_entry_id. Se escribe con record_obra_log_entry.';

alter table public.obra_log_entries enable row level security;
revoke all on public.obra_log_entries from public, anon, authenticated;
grant select on public.obra_log_entries to authenticated;
create policy obra_log_entries_select_member on public.obra_log_entries
  for select to authenticated using (public.is_org_member(organization_id));

-- Inmutable, incluso para el dueño de la tabla. Solo se borra en cascada con la obra.
create or replace function public.bitacora_bloquear_cambios() returns trigger
language plpgsql set search_path to 'public' as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.projects where id = old.project_id) then
    return old;
  end if;
  raise exception 'La bitácora no se modifica ni se borra: corregí la entrada con una nueva' using errcode = '42501';
end $$;
create trigger trg_bloquear_cambios before update or delete on public.obra_log_entries
  for each row execute function public.bitacora_bloquear_cambios();

-- ── Escritura ───────────────────────────────────────────────────────────────
create or replace function public.record_obra_log_entry(
  p_project_id uuid, p_entry_date date, p_kind text, p_body text,
  p_delay_reason text default null, p_lost_days numeric default null,
  p_task_id uuid default null, p_photo_paths text[] default '{}',
  p_supersedes uuid default null, p_reason text default null
) returns uuid
language plpgsql security definer set search_path to 'public' as $$
declare
  v_org uuid; v_task_name text; v_old record; v_id uuid; v_author text; v_path text;
  v_photos text[] := coalesce(p_photo_paths, '{}');
begin
  select organization_id into v_org from public.projects where id = p_project_id;
  if v_org is null then raise exception 'Obra inexistente' using errcode = 'P0002'; end if;
  perform public.planificacion_exigir_editor(v_org);

  if p_entry_date is null or p_entry_date > public.obra_hoy() then
    raise exception 'La fecha de la entrada no puede ser futura' using errcode = '22023';
  end if;
  if p_body is null or btrim(p_body) = '' then
    raise exception 'Escribí qué pasó' using errcode = '22023';
  end if;
  if p_kind = 'delay' then
    if p_delay_reason is null then raise exception 'Indicá el motivo de la demora' using errcode = '22023'; end if;
  elsif p_delay_reason is not null or p_lost_days is not null then
    raise exception 'El motivo y los días perdidos son solo para demoras' using errcode = '22023';
  end if;

  if p_task_id is not null then
    select name into v_task_name from public.project_tasks where id = p_task_id and project_id = p_project_id;
    if v_task_name is null then raise exception 'La tarea no es de esta obra' using errcode = '22023'; end if;
  end if;

  if cardinality(v_photos) > 6 then raise exception 'Hasta 6 fotos por entrada' using errcode = '22023'; end if;
  foreach v_path in array v_photos loop
    if v_path is null or v_path not like v_org::text || '/' || p_project_id::text || '/%' or v_path like '%..%' then
      raise exception 'Foto de otra obra o ruta inválida' using errcode = '22023';
    end if;
  end loop;

  if p_supersedes is not null then
    select * into v_old from public.obra_log_entries where id = p_supersedes;
    if v_old.id is null or v_old.project_id <> p_project_id then
      raise exception 'La entrada a corregir no es de esta obra' using errcode = '22023';
    end if;
    if exists (select 1 from public.obra_log_entries where supersedes_entry_id = p_supersedes) then
      raise exception 'Esa entrada ya fue corregida' using errcode = '22023';
    end if;
    if p_reason is null or btrim(p_reason) = '' then
      raise exception 'Indicá el motivo de la corrección' using errcode = '22023';
    end if;
  end if;

  select nullif(btrim(full_name), '') into v_author from public.profiles where id = auth.uid();

  insert into public.obra_log_entries (organization_id, project_id, entry_date, kind, body, delay_reason, lost_days,
      task_id, task_name, photo_paths, supersedes_entry_id, correction_reason, author_name)
  values (v_org, p_project_id, p_entry_date, p_kind, btrim(p_body), p_delay_reason, p_lost_days,
      p_task_id, v_task_name, v_photos, p_supersedes, nullif(btrim(p_reason), ''), v_author)
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.bitacora_bloquear_cambios() from public, anon, authenticated;
revoke all on function public.record_obra_log_entry(uuid, date, text, text, text, numeric, uuid, text[], uuid, text) from public, anon;
grant execute on function public.record_obra_log_entry(uuid, date, text, text, text, numeric, uuid, text[], uuid, text) to authenticated;

-- ── Fotos ───────────────────────────────────────────────────────────────────
-- Solo donde existe Storage (en producción; la base de pruebas del CI no lo tiene).
do $$
begin
  if to_regclass('storage.objects') is null then return; end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('obra-log', 'obra-log', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do nothing;

  execute $p$ drop policy if exists obra_log_select on storage.objects $p$;
  execute $p$ create policy obra_log_select on storage.objects for select to authenticated using (
    bucket_id = 'obra-log' and public.is_org_member((storage.foldername(name))[1])
  ) $p$;

  execute $p$ drop policy if exists obra_log_insert on storage.objects $p$;
  execute $p$ create policy obra_log_insert on storage.objects for insert to authenticated with check (
    bucket_id = 'obra-log'
    and public.is_org_member_with_role((storage.foldername(name))[1], array['owner','admin','editor'])
    and exists (select 1 from public.projects p
                 where p.id::text = (storage.foldername(objects.name))[2]
                   and p.organization_id::text = (storage.foldername(objects.name))[1])
  ) $p$;

  -- Sin update: una foto no se reemplaza. Se borra solo si quien la subió no la dejó en una entrada.
  execute $p$ drop policy if exists obra_log_delete on storage.objects $p$;
  execute $p$ create policy obra_log_delete on storage.objects for delete to authenticated using (
    bucket_id = 'obra-log' and owner_id = auth.uid()::text
    and not exists (select 1 from public.obra_log_entries e where objects.name = any(e.photo_paths))
  ) $p$;
end $$;
