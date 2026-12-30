-- Volta atrás na correção 3: o banco deixa de exigir o segundo passo (aal2).
create or replace function public.is_admin()
returns boolean language sql stable set search_path to ''
as $$ select coalesce(auth.uid() = 'e0a315bb-3614-4dbb-b020-3e8175a67e8a'::uuid, false); $$;
