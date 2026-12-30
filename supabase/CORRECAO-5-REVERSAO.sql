-- Volta a permitir contas novas (também serve para criar uma segunda conta de Admin:
-- execute a primeira linha, crie a conta e repita a migração 20270101_fechar_contas_novas.sql).
drop trigger if exists bloquear_contas_novas on auth.users;

-- Volta a permitir a gravação direta de mensagens por visitantes.
grant insert on public.mensagens to anon;
create policy mensagens_insert_anon on public.mensagens for insert to anon with check (true);
