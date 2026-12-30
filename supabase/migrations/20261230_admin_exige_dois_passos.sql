-- O banco passa a exigir o código de dois passos (aal2) em tudo o que é do Admin.
-- Antes, as regras só conferiam a conta; o segundo passo era exigido apenas no ecrã.
begin;

create or replace function public.is_admin()
returns boolean
language sql
stable
set search_path to ''
as $$
  select coalesce(
    auth.uid() = 'e0a315bb-3614-4dbb-b020-3e8175a67e8a'::uuid
    and auth.jwt() ->> 'aal' = 'aal2',
    false
  );
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- Troca a condição antiga pela nova em cada regra do Admin, sem mexer no resto da regra.
do $$
declare
  r record;
  antiga constant text := '\(+\s*(SELECT auth\.uid\(\) AS uid\)|auth\.uid\(\)) = ''e0a315bb-3614-4dbb-b020-3e8175a67e8a''::uuid\)';
  nova constant text := '(select public.is_admin())';
begin
  for r in
    select * from pg_policies
    where schemaname in ('public', 'storage')
      and coalesce(qual, '') || coalesce(with_check, '') like '%e0a315bb-3614-4dbb-b020-3e8175a67e8a%'
  loop
    execute format('alter policy %I on %I.%I %s %s', r.policyname, r.schemaname, r.tablename,
      'using (' || regexp_replace(r.qual, antiga, nova, 'g') || ')',
      'with check (' || regexp_replace(r.with_check, antiga, nova, 'g') || ')');
  end loop;

  if exists (
    select 1 from pg_policies
    where schemaname in ('public', 'storage')
      and coalesce(qual, '') || coalesce(with_check, '') ~ 'e0a315bb'
  ) then
    raise exception 'Ficou alguma regra do Admin por trocar; nada foi alterado.';
  end if;
end $$;

create or replace function public.log_admin_activity(
  p_activity_type text, p_title text, p_detail text default null, p_entity_type text default null,
  p_entity_id text default null, p_severity text default 'info', p_metadata jsonb default '{}'::jsonb
) returns bigint
language plpgsql
security definer
set search_path to ''
as $$
declare
  new_id bigint;
begin
  if not public.is_admin() then
    raise exception 'Acesso administrativo negado.' using errcode = '42501';
  end if;

  insert into public.admin_activity(
    activity_type, title, detail, entity_type, entity_id, severity, metadata
  ) values (
    p_activity_type, p_title, p_detail, p_entity_type, p_entity_id,
    p_severity, coalesce(p_metadata, '{}'::jsonb)
  ) returning id into new_id;

  return new_id;
end;
$$;

commit;
