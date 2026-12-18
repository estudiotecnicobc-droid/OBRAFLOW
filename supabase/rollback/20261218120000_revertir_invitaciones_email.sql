-- Revierte 20261218120000_invitaciones_email_obligatorio.sql: vuelve a aceptar invitaciones con cualquier cuenta
-- que tenga el enlace (deja abierto el problema). Usar solo ante una falla grave.
alter table public.invitations drop constraint if exists invitations_invited_email_format;
alter table public.invitations alter column invited_email drop not null;



CREATE OR REPLACE FUNCTION "public"."accept_invitation"("p_token" "text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare v_inv invitations%rowtype; v_user_id uuid := auth.uid();
begin
  if v_user_id is null then return json_build_object('error', 'No autenticado.'); end if;
  select * into v_inv from invitations where token = p_token for update;
  if not found then return json_build_object('error', 'Invitación no encontrada.'); end if;
  if v_inv.accepted_at is not null then return json_build_object('error', 'Esta invitación ya fue utilizada.'); end if;
  if v_inv.expires_at < now() then return json_build_object('error', 'La invitación ha expirado.'); end if;
  if v_inv.role not in ('admin','editor','viewer') then return json_build_object('error', 'Rol de invitación inválido.'); end if;
  if exists (select 1 from organization_members where organization_id = v_inv.organization_id and user_id = v_user_id) then
    return json_build_object('error', 'Ya sos miembro de esta organización.');
  end if;
  insert into organization_members (user_id, organization_id, role) values (v_user_id, v_inv.organization_id, v_inv.role);
  update invitations set accepted_at = now(), accepted_by = v_user_id where id = v_inv.id;
  return json_build_object('ok', true, 'organization_id', v_inv.organization_id::text);
end; $$;

CREATE OR REPLACE FUNCTION "public"."get_invitation_by_token"("p_token" "text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_inv      public.invitations%ROWTYPE;
  v_org_name text;
BEGIN
  SELECT i.*
  INTO v_inv
  FROM public.invitations i
  WHERE i.token = p_token;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  -- Si querés, podés endurecer esto también:
  IF v_inv.accepted_at IS NOT NULL THEN
    RETURN NULL;
  END IF;

  IF v_inv.expires_at IS NOT NULL AND v_inv.expires_at < now() THEN
    RETURN NULL;
  END IF;

  SELECT name
  INTO v_org_name
  FROM public.organizations
  WHERE id = v_inv.organization_id;

  RETURN json_build_object(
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
END;
$$;


grant execute on function public.accept_invitation(text) to authenticated;
grant execute on function public.get_invitation_by_token(text) to authenticated;
