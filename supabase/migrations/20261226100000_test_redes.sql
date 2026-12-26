-- Test para redes (obraflow.net/test): respuestas anónimas y contactos con consentimiento.
-- El visitante no tiene cuenta. Nadie escribe ni lee las tablas directo: anon usa tres funciones y
-- solo master_admin puede leer. No guarda IP ni navegador.
-- Reversión: supabase/rollback/20261226100000_revertir_test_redes.sql

create table public.quiz_responses (
  id uuid primary key,
  created_at timestamptz not null default now(),
  role text not null check (role in ('oficio', 'estudio', 'constructora', 'comitente')),
  profile text not null check (profile in ('v', 'p', 't', 'g', 'ok', 'comitente')),
  answers jsonb not null check (jsonb_typeof(answers) = 'object' and length(answers::text) <= 300),
  utm jsonb not null default '{}'::jsonb check (jsonb_typeof(utm) = 'object' and length(utm::text) <= 500),
  clicked_at timestamptz
);
create index quiz_responses_created_at_idx on public.quiz_responses (created_at);

-- Aparte de las respuestas: se puede borrar un contacto sin perder la estadística.
create table public.quiz_contacts (
  response_id uuid primary key references public.quiz_responses (id) on delete cascade,
  created_at timestamptz not null default now(),
  contact text not null,
  consent_text text not null
);
create index quiz_contacts_created_at_idx on public.quiz_contacts (created_at);

alter table public.quiz_responses enable row level security;
alter table public.quiz_contacts enable row level security;
revoke all on public.quiz_responses, public.quiz_contacts from public, anon, authenticated;
grant select on public.quiz_responses, public.quiz_contacts to authenticated;
create policy quiz_responses_select_master_admin on public.quiz_responses for select to authenticated using (public.is_master_admin());
create policy quiz_contacts_select_master_admin on public.quiz_contacts for select to authenticated using (public.is_master_admin());

-- El tope por hora corta una carga masiva; pasado el tope se descarta sin error.
create function public.save_quiz_response(p_id uuid, p_role text, p_profile text, p_answers jsonb, p_utm jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.quiz_responses where created_at > now() - interval '1 hour') >= 3000 then
    return;
  end if;
  insert into public.quiz_responses (id, role, profile, answers, utm)
  values (p_id, p_role, p_profile, p_answers, coalesce(p_utm, '{}'::jsonb))
  on conflict (id) do nothing;
end $$;

create function public.mark_quiz_click(p_id uuid)
returns void language sql security definer set search_path = '' as $$
  update public.quiz_responses set clicked_at = now()
  where id = p_id and clicked_at is null and created_at > now() - interval '1 day';
$$;

create function public.save_quiz_contact(p_id uuid, p_contact text, p_consent boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_contact text := btrim(coalesce(p_contact, ''));
begin
  if p_consent is not true or length(v_contact) > 254 then return false; end if;
  if position('@' in v_contact) > 0 then
    if v_contact !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then return false; end if;
    v_contact := lower(v_contact);
  else
    if v_contact !~ '^[-+0-9 ().]+$' then return false; end if;
    v_contact := regexp_replace(v_contact, '[^0-9]', '', 'g');
    if v_contact !~ '^[0-9]{8,15}$' then return false; end if;
  end if;
  if not exists (select 1 from public.quiz_responses where id = p_id and created_at > now() - interval '1 day') then
    return false;
  end if;
  if (select count(*) from public.quiz_contacts where created_at > now() - interval '1 hour') >= 300 then
    return false;
  end if;
  insert into public.quiz_contacts (response_id, contact, consent_text)
  values (p_id, v_contact, 'Acepto que ObraFlow guarde este dato junto con mis respuestas para contactarme.')
  on conflict (response_id) do nothing;
  return true;
end $$;

revoke all on function public.save_quiz_response(uuid, text, text, jsonb, jsonb) from public;
revoke all on function public.mark_quiz_click(uuid) from public;
revoke all on function public.save_quiz_contact(uuid, text, boolean) from public;
grant execute on function public.save_quiz_response(uuid, text, text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.mark_quiz_click(uuid) to anon, authenticated;
grant execute on function public.save_quiz_contact(uuid, text, boolean) to anon, authenticated;
