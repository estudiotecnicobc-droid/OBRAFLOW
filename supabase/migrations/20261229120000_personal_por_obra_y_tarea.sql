-- ============================================================================
-- Personal: quiénes hay en la empresa, en qué obra trabajan y qué tarea hacen.
-- Spec: docs/specs/personal-por-obra.md · Tests: supabase/tests/planificacion/60_personal.sql
--
--  * staff: personas o equipos de la empresa. No son usuarios de la app ni la receta de
--    costo de los APU (crews, labor_categories): asignarlos no cambia el presupuesto.
--  * project_staff: sumados a mano a una obra. Quien tiene tareas en la obra también
--    trabaja en ella, sin necesidad de una fila acá.
--  * project_task_staff: quién hace cada tarea del plan. Si la tarea se borra, la asignación también.
--  * Las fechas no se guardan: salen del cronograma de las tareas.
--  * Datos personales mínimos (Ley 25.326): nombre o apodo y oficio.
-- Migración aditiva: no modifica ni borra datos existentes.
-- ============================================================================

create table public.staff (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  kind             text not null default 'person' check (kind in ('person', 'team')),
  name             text check (name is null or length(btrim(name)) between 1 and 120),
  trade            text check (trade is null or length(btrim(trade)) between 1 and 120),
  team_size        integer check (team_size between 1 and 200),
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (id, organization_id),
  check (name is not null or trade is not null),
  check (kind = 'team' or team_size is null)
);
create index staff_org_idx on public.staff (organization_id);
comment on table public.staff is
  'Personas y equipos de la empresa. Solo nombre o apodo y oficio: no guardar DNI, CUIL ni datos de contacto.';

create table public.project_staff (
  project_id       uuid not null,
  staff_id         uuid not null,
  organization_id  uuid not null,
  created_at       timestamptz not null default now(),
  primary key (project_id, staff_id),
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete cascade,
  foreign key (staff_id, organization_id) references public.staff (id, organization_id) on delete cascade
);
create index project_staff_staff_idx on public.project_staff (staff_id);
create index project_staff_org_idx on public.project_staff (organization_id);

create table public.project_task_staff (
  task_id          uuid not null,
  staff_id         uuid not null,
  project_id       uuid not null,
  organization_id  uuid not null,
  created_at       timestamptz not null default now(),
  primary key (task_id, staff_id),
  foreign key (task_id, project_id, organization_id) references public.project_tasks (id, project_id, organization_id) on delete cascade,
  foreign key (staff_id, organization_id) references public.staff (id, organization_id) on delete cascade
);
create index project_task_staff_staff_idx on public.project_task_staff (staff_id);
create index project_task_staff_org_idx on public.project_task_staff (organization_id);

-- Lectura para los miembros de la empresa; escritura para dueño, administrador y editor.
do $$
declare t text;
begin
  foreach t in array array['staff', 'project_staff', 'project_task_staff'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_org_member(organization_id))', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.is_org_member_with_role(organization_id, array[''owner'',''admin'',''editor'']))', t || '_insert', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.is_org_member_with_role(organization_id, array[''owner'',''admin'',''editor'']))', t || '_delete', t);
  end loop;
end $$;

grant update (kind, name, trade, team_size, is_active, updated_at) on public.staff to authenticated;
create policy staff_update on public.staff for update to authenticated
  using (public.is_org_member_with_role(organization_id, array['owner','admin','editor']))
  with check (public.is_org_member_with_role(organization_id, array['owner','admin','editor']));
