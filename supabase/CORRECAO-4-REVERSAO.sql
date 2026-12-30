-- Desfaz a correção 4 no banco: para a rotina diária.
-- Para as galerias vencidas voltarem a abrir, execute também a função
-- client_access_login_internal de migrations/20260822_client_access_rate_limit_setup.sql.
select cron.unschedule('session-lifecycle-daily');
