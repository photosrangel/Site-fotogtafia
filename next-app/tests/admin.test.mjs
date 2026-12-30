/* Entrada no Admin com uma conta inventada. Mesmas regras do percurso-cliente: o navegador só recebe respostas falsas. */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const PORT = 3988;
const SITE = `http://localhost:${PORT}`;
const API = 'https://teste.supabase.co';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
const ler = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const supabaseLib = `${await ler('node_modules/@supabase/supabase-js/dist/umd/supabase.js')}\nexport const createClient = supabase.createClient;`;
const adminId = (await ler('public/legacy/js/core/admin-config.js')).match(/[0-9a-f-]{36}/)[0];

const base64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const agora = Math.floor(Date.now() / 1000);
const data = '2026-01-01T00:00:00Z';
const user = { id: adminId, aud: 'authenticated', role: 'authenticated', email: 'teste@example.com', app_metadata: {}, user_metadata: {}, created_at: data, factors: [{ id: 'f1', factor_type: 'totp', status: 'verified', friendly_name: 'x', created_at: data, updated_at: data }] };
const sessao = { access_token: `${base64({ alg: 'HS256', typ: 'JWT' })}.${base64({ sub: adminId, aal: 'aal2', amr: [{ method: 'totp', timestamp: agora }], exp: agora + 36000, role: 'authenticated' })}.eHh4`, refresh_token: 'r', token_type: 'bearer', expires_in: 36000, expires_at: agora + 36000, user };

let server, browser;
before(async () => {
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], { cwd: new URL('..', import.meta.url), stdio: 'ignore' });
  for (let i = 0; ; i += 1) {
    if (server.exitCode !== null || i > 60) throw new Error('O site de teste não arrancou. Correr primeiro npm run build.');
    if (await fetch(`${SITE}/legacy/admin-v2.html`).then(r => r.ok, () => false)) break;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => { await browser?.close(); server?.kill(); });

test('a biblioteca do Supabase tem versão fixa, igual à testada', async () => {
  const { version } = JSON.parse(await ler('node_modules/@supabase/supabase-js/package.json'));
  for (const file of ['area-cliente.html', 'js/main.js', 'js/core/supabase-client.js']) {
    assert.deepEqual((await ler(`public/legacy/${file}`)).match(/supabase-js@[^/]+/g), [`supabase-js@${version}`], file);
  }
});

test('entrada: a verificação dupla da sessão não devolve ao ecrã de login', async () => {
  const context = await browser.newContext();
  const erros = [], escritas = [];
  await context.addInitScript(s => localStorage.setItem('sb-teste-auth-token', s), JSON.stringify(sessao));
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname.endsWith('/supabase-config.js')) return route.fulfill({ contentType: 'text/javascript', body: `export const SUPABASE_URL='${API}';export const SUPABASE_ANON_KEY='teste';export const TURNSTILE_SITE_KEY='';` });
    if (url.origin === SITE || !url.protocol.startsWith('http')) return route.continue();
    if (url.hostname === 'cdn.jsdelivr.net') return route.fulfill({ contentType: 'text/javascript', headers: CORS, body: supabaseLib });
    if (url.origin !== API) return route.abort();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (url.pathname === '/auth/v1/user') return route.fulfill({ headers: CORS, json: user });
    if (!['GET', 'HEAD'].includes(request.method())) escritas.push(`${request.method()} ${url.pathname}`);
    await new Promise(resolve => setTimeout(resolve, 150)); // dá tempo para as duas verificações se cruzarem
    const single = (request.headers().accept || '').includes('pgrst.object');
    return route.fulfill({ json: single ? {} : [], headers: { ...CORS, 'content-range': '*/0' } });
  });
  const page = await context.newPage();
  page.on('pageerror', error => erros.push(error.message));
  page.on('console', message => { if (/subscribe|verificar sessão/.test(message.text())) erros.push(message.text()); });
  await page.goto(`${SITE}/legacy/admin-v2.html`);
  await page.waitForTimeout(2500);
  assert.deepEqual(erros, []);
  assert.equal(await page.locator('#app').isVisible(), true, 'o painel devia estar aberto');
  assert.equal(await page.locator('#login-screen').isVisible(), false, 'o login devia estar escondido');
  assert.deepEqual(escritas, []);
  await context.close();
});
