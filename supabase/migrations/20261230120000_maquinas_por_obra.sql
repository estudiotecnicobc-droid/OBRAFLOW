-- ============================================================================
-- Máquinas: cuáles tiene la empresa y quién pone cada una en cada obra.
-- Spec: docs/specs/maquinas-por-obra.md · Tests: supabase/tests/planificacion/70_maquinas.sql
--
--  * company_equipment: precio y duración propios, y desde/hasta cuándo la tiene la empresa.
--    Las fechas evitan que marcar o desmarcar cambie el presupuesto de obras ya creadas.
--  * project_equipment: una fila por obra. choices = {"hormigonera": "own" | "rent" | "contractor"}.
--  * equipment_id es la clave del listado de la app (src/features/equipment/equipmentCatalog.ts).
-- Migración aditiva: no modifica ni borra datos existentes.
-- ============================================================================

create table public.company_equipment (
  organization_id  uuid not null references public.organizations (id) on delete cascade,
  equipment_id     text not null check (equipment_id ~ '^[a-z0-9-]{1,60}$'),
  purchase_price   numeric check (purchase_price > 0),
  life_days        integer check (life_days between 1 and 100000),
  owned_since      timestamptz,
  owned_until      timestamptz,
  updated_at       timestamptz not null default now(),
  primary key (organization_id, equipment_id),
  check (owned_until is null or owned_since is not null)
);

create table public.project_equipment (
  project_id       uuid primary key,
  organization_id  uuid not null,
  choices          jsonb not null default '{}'::jsonb,
  charge_wear      boolean not null default true,
  updated_at       timestamptz not null default now(),
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete cascade,
  check (jsonb_typeof(choices) = 'object' and pg_column_size(choices) < 8192),
  check (not jsonb_path_exists(choices, 'strict $.* ? (@.type() != "string" || (@ != "own" && @ != "rent" && @ != "contractor"))'))
);
create index project_equipment_org_idx on public.project_equipment (organization_id);

-- Lectura para los miembros de la empresa; escritura para dueño, administrador y editor.
do $$
declare t text;
begin
  foreach t in array array['company_equipment', 'project_equipment'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_org_member(organization_id))', t || '_select', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.is_org_member_with_role(organization_id, array[''owner'',''admin'',''editor'']))', t || '_insert', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.is_org_member_with_role(organization_id, array[''owner'',''admin'',''editor''])) with check (public.is_org_member_with_role(organization_id, array[''owner'',''admin'',''editor'']))', t || '_update', t);
  end loop;
end $$;
