-- Fotos de la bitácora: subir solo a obras de la propia empresa con rol de edición; una foto
-- que quedó en una entrada no se borra; otra empresa no las ve.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
create function pg_temp.expect_denied(p_sql text, p_label text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when insufficient_privilege then raise notice 'ok: % rechazado', p_label; return; end;
  raise exception 'FALLA: % debía rechazarse y se ejecutó', p_label;
end $$;
create function pg_temp.check(p_ok boolean, p_label text) returns void language plpgsql as $$
begin if p_ok is not true then raise exception 'FALLA: %', p_label; end if; end $$;
grant execute on all functions in schema pg_temp to authenticated;

select pg_temp.check((select not public and file_size_limit = 5242880 from storage.buckets where id = 'obra-log'), 'bucket privado de 5 MB');

insert into public.organizations (id, name) values ('00000000-0000-0000-0000-00000000000a', 'X'), ('00000000-0000-0000-0000-00000000000b', 'Y');
insert into public.organization_members (organization_id, user_id, role) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000e1', 'editor'),
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000f1', 'viewer'),
  ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000c2', 'owner');
insert into public.projects (id, organization_id, name, start_date) values
  ('00000000-0000-0000-0000-0000000001c1', '00000000-0000-0000-0000-00000000000a', 'X', public.obra_hoy() - 5),
  ('00000000-0000-0000-0000-0000000001c2', '00000000-0000-0000-0000-00000000000b', 'Y', public.obra_hoy() - 5);

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000e1';
insert into storage.objects (bucket_id, name, owner_id) values
  ('obra-log', '00000000-0000-0000-0000-00000000000a/00000000-0000-0000-0000-0000000001c1/a.jpg', '00000000-0000-0000-0000-0000000000e1'),
  ('obra-log', '00000000-0000-0000-0000-00000000000a/00000000-0000-0000-0000-0000000001c1/huerfana.jpg', '00000000-0000-0000-0000-0000000000e1');
select pg_temp.expect_denied($$insert into storage.objects (bucket_id, name, owner_id) values ('obra-log', '00000000-0000-0000-0000-00000000000a/00000000-0000-0000-0000-0000000001c2/z.jpg', 'x')$$, 'subir a una obra de otra empresa con la carpeta propia');
select pg_temp.expect_denied($$insert into storage.objects (bucket_id, name, owner_id) values ('obra-log', '00000000-0000-0000-0000-00000000000b/00000000-0000-0000-0000-0000000001c2/z.jpg', 'x')$$, 'subir a la carpeta de otra empresa');
select public.record_obra_log_entry('00000000-0000-0000-0000-0000000001c1', public.obra_hoy(), 'note', 'Con foto', null, null, null,
  array['00000000-0000-0000-0000-00000000000a/00000000-0000-0000-0000-0000000001c1/a.jpg']);
delete from storage.objects where name like '%/a.jpg';
delete from storage.objects where name like '%/huerfana.jpg';
select pg_temp.check((select array_agg(name) = array['00000000-0000-0000-0000-00000000000a/00000000-0000-0000-0000-0000000001c1/a.jpg'] from storage.objects), 'la foto de la entrada queda; la huérfana se borró');

set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000f1';
select pg_temp.check((select count(*) = 1 from storage.objects), 'el lector ve la foto');
select pg_temp.expect_denied($$insert into storage.objects (bucket_id, name, owner_id) values ('obra-log', '00000000-0000-0000-0000-00000000000a/00000000-0000-0000-0000-0000000001c1/b.jpg', 'x')$$, 'lector sube una foto');
set request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.check((select count(*) = 0 from storage.objects), 'otra empresa no ve las fotos');
reset role;
\echo 'fotos de la bitácora: OK'
