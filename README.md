# Site e CRM Rangel Santos Fotografia

Só há uma versão do site: a pasta `next-app/`. As cópias antigas foram retiradas em dezembro de 2026 e continuam no histórico do Git.

| Onde | O que é |
|---|---|
| `next-app/app`, `components`, `lib` | Páginas públicas (Next.js) |
| `next-app/public/legacy/admin-v2.html`, `js/`, `css/` | Admin, aberto em `/admin` dentro de um iframe |
| `next-app/public/legacy/area-cliente.html` | Área do Cliente, inserida em `/area-cliente` |
| `next-app/app/foto` | Miniaturas das fotos públicas. O original nunca é alterado |
| `supabase/migrations`, `supabase/*REVERSAO*.sql` | Alterações da base de dados e como as desfazer |
| `supabase/functions` | Funções do servidor (acesso do cliente, e-mails, prazos) |

## Publicar e voltar atrás

Tudo o que entra no ramo `main` é publicado pela Vercel. Para voltar atrás, publicar de novo a versão anterior do código. A base de dados não volta atrás com o código.

Antes de publicar, em `next-app/`: `npm ci`, `npm run typecheck`, `npm run build`, `npm test` (entrada no Admin e percurso do cliente, com dados inventados; precisa do Google Chrome) e, com o site ligado (`npm start`), `npm run verificar`.

## Configuração (só os nomes, nunca os valores)

- Vercel: ver `next-app/.env.example`.
- Supabase, segredos das funções: `RESEND_API_KEY`, `EMAIL_FROM`, `SITE_URL`, `PHOTOGRAPHER_EMAIL`, `TURNSTILE_SECRET_KEY`, `ADMIN_LOGIN_RATE_LIMIT_PEPPER`, `CLIENT_ACCESS_RATE_LIMIT_PEPPER`, `CONTACT_RATE_LIMIT_PEPPER`. A chave da rotina diária está no Vault, em `session_lifecycle_secret`.
