-- Con un segundo factor activo, el administrador necesita una sesión que lo haya usado. Corre al final.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
create function pg_temp.igual(p_real anyelement, p_esperado anyelement, p_label text) returns void language plpgsql as $$
begin
  if p_real is distinct from p_esperado then raise exception 'FALLA %: dio % y se esperaba %', p_label, p_real, p_esperado; end if;
end $$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
set request.jwt.claims = '{"aal":"aal1"}';
select pg_temp.igual(public.is_master_admin(), true, 'admin sin factor');
reset role;
insert into auth.mfa_factors (user_id, status) values ('00000000-0000-0000-0000-0000000000a1', 'unverified');
set role authenticated;
select pg_temp.igual(public.is_master_admin(), true, 'admin con factor a medio activar');
reset role;
update auth.mfa_factors set status = 'verified';

set role authenticated;
select pg_temp.igual(public.is_master_admin(), false, 'admin con factor y sin código');
do $$ begin
  begin perform public.admin_overview(); raise exception 'FALLA: entró sin código (F1)'; exception when insufficient_privilege then null; end;
  begin perform public.admin_open_project('00000000-0000-0000-0000-0000000001a3'); raise exception 'FALLA: abrió una obra sin código'; exception when insufficient_privilege then null; end;
end $$;
set request.jwt.claims = '';
select pg_temp.igual(public.is_master_admin(), false, 'sesión sin nivel');
set request.jwt.claims = '{"aal":"aal2"}';
select pg_temp.igual(public.is_master_admin(), true, 'admin con código');
select public.admin_overview() is not null as entra;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.igual(public.is_master_admin(), false, 'usuario común con código');
do $$ begin
  begin perform 1 from auth.mfa_factors; raise exception 'FALLA: leyó factores'; exception when insufficient_privilege then null; end;
end $$;
reset role;

begin;
\i ../../rollback/20270103100000_revertir_admin_segundo_factor.sql
set local request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000a1';
set local request.jwt.claims = '{"aal":"aal1"}';
select pg_temp.igual(public.is_master_admin(), true, 'rollback');
rollback;
select 'OK 50_segundo_factor';
