-- Una invitación solo la acepta la cuenta del email invitado, con el email confirmado.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-00000000000a', 'duenio@empresa.test',  now()),
  ('00000000-0000-0000-0000-00000000000b', 'Invitado@Empresa.test', now()),  -- mayúsculas distintas a la invitación
  ('00000000-0000-0000-0000-00000000000c', 'intruso@otro.test',    now()),
  ('00000000-0000-0000-0000-00000000000d', 'sinconfirmar@empresa.test', null);

insert into public.organizations (id, name) values ('00000000-0000-0000-0000-0000000000e1', 'Constructora Test');
insert into public.organization_members (organization_id, user_id, role) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000a', 'owner');

create function pg_temp.fails(p_sql text, p_label text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'FALLA: % debía rechazarse y se ejecutó', p_label;
exception
  when not_null_violation or check_violation then raise notice 'ok: % rechazado', p_label;
end $$;

create function pg_temp.expect_code(p_res json, p_code text, p_label text) returns void language plpgsql as $$
begin
  if coalesce(p_res->>'code', case when (p_res->>'ok')::boolean then 'ok' end, '') <> p_code then
    raise exception 'FALLA: % esperaba % y devolvió %', p_label, p_code, p_res;
  end if;
  raise notice 'ok: %', p_label;
end $$;

-- El dueño crea invitaciones
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';

select pg_temp.fails($q$insert into public.invitations (organization_id, role, created_by)
  values ('00000000-0000-0000-0000-0000000000e1', 'editor', auth.uid())$q$, 'invitación sin email');
select pg_temp.fails($q$insert into public.invitations (organization_id, role, created_by, invited_email)
  values ('00000000-0000-0000-0000-0000000000e1', 'editor', auth.uid(), 'no-es-un-email')$q$, 'invitación con email inválido');

insert into public.invitations (organization_id, role, created_by, invited_email, token) values
  ('00000000-0000-0000-0000-0000000000e1', 'editor', auth.uid(), 'invitado@empresa.test', 'tok-invitado'),
  ('00000000-0000-0000-0000-0000000000e1', 'viewer', auth.uid(), 'sinconfirmar@empresa.test', 'tok-sinconfirmar'),
  ('00000000-0000-0000-0000-0000000000e1', 'admin', auth.uid(), 'otro@empresa.test', 'tok-vencida');
reset role;
update public.invitations set expires_at = now() - interval '1 day' where token = 'tok-vencida';

-- Intruso con el enlace reenviado: rechazado y sin membresía
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pg_temp.expect_code(public.accept_invitation('tok-invitado'), 'email_mismatch', 'intruso con el enlace');
do $$ begin
  if exists (select 1 from public.organization_members where user_id = '00000000-0000-0000-0000-00000000000c') then
    raise exception 'FALLA: el intruso quedó como miembro';
  end if;
end $$;
-- La invitación sigue disponible para su destinatario
select pg_temp.expect_code(public.accept_invitation('tok-vencida'), 'expired', 'invitación vencida');

-- Cuenta del email invitado sin confirmar
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000d';
select pg_temp.expect_code(public.accept_invitation('tok-sinconfirmar'), 'email_unconfirmed', 'email sin confirmar');

-- Destinatario (otro uso de mayúsculas): acepta y queda como editor
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.expect_code(public.accept_invitation('tok-invitado'), 'ok', 'destinatario acepta');
select pg_temp.expect_code(public.accept_invitation('tok-invitado'), 'already_used', 'segundo uso del enlace');
reset role;

do $$ begin
  if not exists (select 1 from public.organization_members
                 where user_id = '00000000-0000-0000-0000-00000000000b' and role = 'editor') then
    raise exception 'FALLA: el destinatario no quedó como editor';
  end if;
  if (select accepted_by from public.invitations where token = 'tok-invitado') <> '00000000-0000-0000-0000-00000000000b' then
    raise exception 'FALLA: accepted_by no registra al destinatario';
  end if;
end $$;

-- Sin sesión
set role authenticated;
reset request.jwt.claim.sub;
select pg_temp.expect_code(public.accept_invitation('tok-sinconfirmar'), 'not_authenticated', 'sin sesión');
reset role;

-- anon no puede ejecutar ninguna de las dos funciones
do $$ begin
  if has_function_privilege('anon', 'public.accept_invitation(text)', 'execute')
     or has_function_privilege('anon', 'public.get_invitation_by_token(text)', 'execute') then
    raise exception 'FALLA: anon puede ejecutar funciones de invitación';
  end if;
end $$;

\echo 'invitaciones: todos los casos pasaron'
