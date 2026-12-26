\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@test.local'),
  ('00000000-0000-0000-0000-0000000000c1', 'comun@test.local');
insert into public.profiles (id, full_name, system_role) values
  ('00000000-0000-0000-0000-0000000000a1', 'Admin', 'master_admin'),
  ('00000000-0000-0000-0000-0000000000c1', 'Común', 'user');

create function pg_temp.fails(p_sql text, p_label text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when insufficient_privilege or check_violation then
    return;
  end;
  raise exception 'FALLA: % debía rechazarse', p_label;
end $$;
create function pg_temp.eq(p_got anyelement, p_want anyelement, p_label text) returns void language plpgsql as $$
begin
  if p_got is distinct from p_want then raise exception 'FALLA: % dio % y se esperaba %', p_label, p_got, p_want; end if;
end $$;

-- Visitante sin cuenta
set role anon;
select public.save_quiz_response('00000000-0000-0000-0000-000000000001', 'estudio', 'p', '{"rol":1,"p":0}', '{"source":"instagram"}');
select public.save_quiz_response('00000000-0000-0000-0000-000000000001', 'oficio', 'v', '{}', '{}');
select public.save_quiz_response('00000000-0000-0000-0000-000000000002', 'oficio', 'v', '{}', null);
select public.mark_quiz_click('00000000-0000-0000-0000-000000000001');
select pg_temp.fails($q$select public.save_quiz_response(gen_random_uuid(), 'otro', 'p', '{}', '{}')$q$, 'rol desconocido');
select pg_temp.fails($q$select public.save_quiz_response(gen_random_uuid(), 'estudio', 'p', jsonb_build_object('x', repeat('a', 400)), '{}')$q$, 'respuesta larga');
select pg_temp.fails('select * from public.quiz_responses', 'lectura anónima de respuestas');
select pg_temp.fails('select * from public.quiz_contacts', 'lectura anónima de contactos');
select pg_temp.fails($q$insert into public.quiz_contacts values (gen_random_uuid(), now(), 'a@b.com', 'x')$q$, 'escritura directa');

select pg_temp.eq(public.save_quiz_contact('00000000-0000-0000-0000-000000000001', 'a@b.com', false), false, 'sin consentimiento');
select pg_temp.eq(public.save_quiz_contact('00000000-0000-0000-0000-000000000001', 'a@b.com', null), false, 'consentimiento nulo');
select pg_temp.eq(public.save_quiz_contact('00000000-0000-0000-0000-000000000001', 'hola', true), false, 'contacto inválido');
select pg_temp.eq(public.save_quiz_contact('00000000-0000-0000-0000-000000000009', 'a@b.com', true), false, 'respuesta inexistente');
select pg_temp.eq(public.save_quiz_contact('00000000-0000-0000-0000-000000000001', ' Ana@Estudio.com ', true), true, 'mail');
select pg_temp.eq(public.save_quiz_contact('00000000-0000-0000-0000-000000000001', 'pisar@otro.com', true), true, 'segundo envío');
select pg_temp.eq(public.save_quiz_contact('00000000-0000-0000-0000-000000000002', '+54 9 (11) 5555-0100', true), true, 'WhatsApp');
reset role;

-- Usuario común de la app: no ve nada
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.eq((select count(*) from public.quiz_responses), 0::bigint, 'respuestas para usuario común');
select pg_temp.eq((select count(*) from public.quiz_contacts), 0::bigint, 'contactos para usuario común');
select pg_temp.fails('delete from public.quiz_contacts', 'borrado por usuario común');

-- Administrador del sistema
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
select pg_temp.eq((select count(*) from public.quiz_responses), 2::bigint, 'respuestas para master_admin');
select pg_temp.eq((select string_agg(contact, ',' order by contact) from public.quiz_contacts), '5491155550100,ana@estudio.com', 'contactos normalizados y sin pisar');
select pg_temp.eq((select role from public.quiz_responses where clicked_at is not null), 'estudio', 'clic y primera respuesta');
reset role;

-- Tope por hora
insert into public.quiz_responses (id, role, profile, answers) select gen_random_uuid(), 'oficio', 'v', '{}' from generate_series(1, 2998);
set role anon;
select public.save_quiz_response('00000000-0000-0000-0000-000000000003', 'oficio', 'v', '{}', '{}');
reset role;
select pg_temp.eq((select count(*) from public.quiz_responses), 3000::bigint, 'tope por hora');
