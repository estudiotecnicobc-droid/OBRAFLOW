-- Borra las respuestas y los contactos del test: exportarlos antes si hacen falta.
drop function if exists public.save_quiz_contact(uuid, text, boolean);
drop function if exists public.mark_quiz_click(uuid);
drop function if exists public.save_quiz_response(uuid, text, text, jsonb, jsonb);
drop table if exists public.quiz_contacts;
drop table if exists public.quiz_responses;
delete from supabase_migrations.schema_migrations where version = '20261226100000';
