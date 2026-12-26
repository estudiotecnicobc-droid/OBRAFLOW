-- Invitaciones: el email es obligatorio y solo puede aceptarla esa cuenta.
--
-- Antes: accept_invitation validaba solo el token. Cualquiera que tuviera el enlace
-- entraba a la empresa con el rol de la invitación, y el email era opcional.
-- Ahora:
--   1. invitations.invited_email es obligatorio y tiene forma de email.
--   2. accept_invitation exige que la cuenta que acepta tenga ese email (sin distinguir
--      mayúsculas) y que esté confirmado.
--   3. Las dos funciones fijan search_path = '' y solo las ejecuta authenticated.
-- Producción al 18-dic-2026: 2 invitaciones, ambas con email y vencidas; la migración no las cambia.
-- Reversión: supabase/rollback/20261218120000_revertir_invitaciones_email.sql

-- 1. Email obligatorio
alter table public.invitations alter column invited_email set not null;
alter table public.invitations
  add constraint invitations_invited_email_format
  check (btrim(invited_email) ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');

-- 2. Aceptar solo con la cuenta invitada
create or replace function public.accept_invitation(p_token text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv       public.invitations%rowtype;
  v_user_id   uuid := auth.uid();
  v_email     text;
  v_confirmed timestamptz;
begin
  if v_user_id is null then
    return json_build_object('error', 'No autenticado.', 'code', 'not_authenticated');
  end if;

  select * into v_inv from public.invitations where token = p_token for update;
  if not found then
    return json_build_object('error', 'Invitación no encontrada.', 'code', 'not_found');
  end if;
  if v_inv.accepted_at is not null then
    return json_build_object('error', 'Esta invitación ya fue utilizada.', 'code', 'already_used');
  end if;
  if v_inv.expires_at < now() then
    return json_build_object('error', 'La invitación ha expirado.', 'code', 'expired');
  end if;
  if v_inv.role not in ('admin', 'editor', 'viewer') then
    return json_build_object('error', 'Rol de invitación inválido.', 'code', 'invalid_role');
  end if;

  select u.email, u.email_confirmed_at into v_email, v_confirmed
  from auth.users u where u.id = v_user_id;

  if v_email is null or lower(btrim(v_email)) <> lower(btrim(v_inv.invited_email)) then
    return json_build_object(
      'error', 'Esta invitación es para ' || v_inv.invited_email
               || '. Iniciá sesión con esa cuenta para aceptarla.',
      'code', 'email_mismatch');
  end if;
  if v_confirmed is null then
    return json_build_object(
      'error', 'Confirmá tu email antes de aceptar la invitación.',
      'code', 'email_unconfirmed');
  end if;

  if exists (select 1 from public.organization_members
             where organization_id = v_inv.organization_id and user_id = v_user_id) then
    return json_build_object('error', 'Ya sos miembro de esta organización.', 'code', 'already_member');
  end if;

  insert into public.organization_members (user_id, organization_id, role)
  values (v_user_id, v_inv.organization_id, v_inv.role);

  update public.invitations
  set accepted_at = now(), accepted_by = v_user_id
  where id = v_inv.id;

  return json_build_object('ok', true, 'organization_id', v_inv.organization_id::text);
end;
$$;

-- 3. Misma lectura por token que antes, con search_path fijo
create or replace function public.get_invitation_by_token(p_token text)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv      public.invitations%rowtype;
  v_org_name text;
begin
  select i.* into v_inv from public.invitations i where i.token = p_token;
  if not found then return null; end if;
  if v_inv.accepted_at is not null then return null; end if;
  if v_inv.expires_at is not null and v_inv.expires_at < now() then return null; end if;

  select o.name into v_org_name from public.organizations o where o.id = v_inv.organization_id;

  return json_build_object(
    'id',                v_inv.id,
    'organization_id',   v_inv.organization_id::text,
    'organization_name', coalesce(v_org_name, ''),
    'invited_email',     v_inv.invited_email,
    'role',              v_inv.role,
    'token',             v_inv.token,
    'created_at',        v_inv.created_at,
    'expires_at',        v_inv.expires_at,
    'accepted_at',       v_inv.accepted_at
  );
end;
$$;

revoke all on function public.accept_invitation(text) from public, anon;
revoke all on function public.get_invitation_by_token(text) from public, anon;
grant execute on function public.accept_invitation(text) to authenticated;
grant execute on function public.get_invitation_by_token(text) to authenticated;
