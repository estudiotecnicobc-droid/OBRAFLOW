\set ON_ERROR_STOP 1
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.test'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.test'),
  ('00000000-0000-0000-0000-00000000000c', 'c@test.test');

create function pg_temp.denied(p_sql text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when insufficient_privilege then return;
  end;
  raise exception 'FALLA: se ejecutó %', p_sql;
end $$;

create function pg_temp.reason(p json, p_expected text) returns void language plpgsql as $$
begin
  if coalesce(p->>'reason', 'allowed') <> p_expected then
    raise exception 'FALLA: esperaba % y devolvió %', p_expected, p;
  end if;
end $$;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.denied($q$insert into public.audit_log (actor_id, operation, entity, entity_id) values (auth.uid(), 'x', 'x', 'x')$q$);
select pg_temp.denied('update public.audit_log set entity = entity');
select pg_temp.denied('delete from public.audit_log');
select pg_temp.denied('truncate public.audit_log');
select pg_temp.denied($q$insert into public.ai_usage_daily values (auth.uid(), current_date, 0)$q$);
select pg_temp.denied('update public.ai_usage_daily set calls = 0');
select pg_temp.denied('delete from public.ai_usage_daily');

-- 20 consultas pasan, la 21 no
do $$ begin
  for i in 1..20 loop perform pg_temp.reason(public.consume_ai_quota(), 'allowed'); end loop;
  perform pg_temp.reason(public.consume_ai_quota(), 'user_limit');
end $$;

-- Otro usuario tiene su propio tope y no ve el uso ajeno
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select pg_temp.reason(public.consume_ai_quota(), 'allowed');
do $$ begin
  if (select count(*) from public.ai_usage_daily) <> 1 then raise exception 'FALLA: ve uso de otra cuenta'; end if;
end $$;

-- Tope de toda la plataforma
reset role;
update public.ai_usage_daily set calls = 299 where user_id = '00000000-0000-0000-0000-00000000000a';
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000c';
select pg_temp.reason(public.consume_ai_quota(), 'global_limit');

-- El tope es por día
reset role;
update public.ai_usage_daily set day = day - 1;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select pg_temp.reason(public.consume_ai_quota(), 'allowed');

reset role;
set role anon;
select pg_temp.denied('select public.consume_ai_quota()');
select pg_temp.denied('select * from public.audit_log');
select pg_temp.denied('select * from public.ai_usage_daily');
reset role;
