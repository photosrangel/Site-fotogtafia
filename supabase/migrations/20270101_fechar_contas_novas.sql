-- Correção 5: ninguém cria contas novas nem escreve direto na tabela de mensagens.
begin;

create or replace function public.bloquear_contas_novas()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Criação de contas desativada.' using errcode = '42501';
end;
$$;

revoke all on function public.bloquear_contas_novas() from public, anon, authenticated;

-- Só trava contas NOVAS: entrar, mudar a senha e o código de dois passos não passam por aqui.
create or replace trigger bloquear_contas_novas
before insert on auth.users
for each row execute function public.bloquear_contas_novas();

-- O formulário de contacto grava pela função contact-notifications, que tem limite de envios.
drop policy if exists mensagens_insert_anon on public.mensagens;
revoke insert on public.mensagens from anon;

commit;
