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

test('envio: cria as versões leves ao lado do original, e apagar leva as três', async () => {
  const context = await browser.newContext();
  const enviados = new Map(), linhas = [], apagados = [];
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.pathname.endsWith('/supabase-config.js')) return route.fulfill({ contentType: 'text/javascript', body: `export const SUPABASE_URL='${API}';export const SUPABASE_ANON_KEY='teste';` });
    if (url.origin === SITE) return route.continue();
    if (url.hostname === 'cdn.jsdelivr.net') return route.fulfill({ contentType: 'text/javascript', headers: CORS, body: supabaseLib });
    if (url.origin !== API) return route.abort();
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (request.method() === 'DELETE') { apagados.push(request.postDataJSON().prefixes); return route.fulfill({ headers: CORS, json: request.postDataJSON().prefixes.map(name => ({ name })) }); }
    if (url.pathname.startsWith('/storage/')) { enviados.set(decodeURIComponent(url.pathname.split('/object/')[1]), (request.postDataBuffer() || '').toString('latin1')); return route.fulfill({ headers: CORS, json: { Key: 'x' } }); }
    if (request.method() === 'GET') return route.fulfill({ headers: CORS, json: [] });
    linhas.push(request.postDataJSON());
    return route.fulfill({ status: 201, headers: CORS, json: [] });
  });
  const page = await context.newPage();
  await page.goto(`${SITE}/legacy/area-cliente.html`);
  const medidas = await page.evaluate(async () => {
    const tela = document.createElement('canvas'); tela.width = 3000; tela.height = 2000;
    const ctx = tela.getContext('2d');
    for (let i = 0; i < 4000; i += 1) { ctx.fillStyle = `hsl(${i * 7} 60% 50%)`; ctx.fillRect(Math.random() * 3000, Math.random() * 2000, 60, 60); }
    const file = new File([await new Promise(r => tela.toBlob(r, 'image/jpeg', .98))], 'x.jpg', { type: 'image/jpeg' });
    const { uploadGalleryPhoto } = await import('/legacy/js/features/galleries/gallery-upload-service.js');
    const { uploadSessionPhoto } = await import('/legacy/js/features/sessions/session-upload-service.js');
    const { removeFromBucket } = await import('/legacy/js/core/storage-service.js');
    const { makePhotoVersions } = await import('/legacy/js/core/photo-versions.js');
    const erros = [];
    const enviar = async promessa => { const { error } = await promessa; if (error) erros.push(error.message); };
    await enviar(uploadGalleryPhoto({ bucket: 'site-gallery', path: 'g/1.jpg', file, gallery: { id: 'g', title: 'T', published: true }, sortOrder: 1 }));
    for (const [n, type, protection] of [[1, 'final'], [2, 'prova', 'marca'], [3, 'prova', 'faixa']]) await enviar(uploadSessionPhoto({ bucket: 'fotos', path: `e/${n}.jpg`, file, sessionId: 'e', type, sortOrder: n, protection }));
    await removeFromBucket('fotos', ['e/1.jpg']);
    const versoes = await makePhotoVersions(file);
    const lado = async blob => { const b = await createImageBitmap(blob); return [b.width, b.height, blob.type]; };
    // Como no Safari, que não cria WebP: a foto segue sem versões.
    const original = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (fim, tipo, q) { return original.call(this, fim, tipo === 'image/webp' ? 'image/png' : tipo, q); };
    await enviar(uploadGalleryPhoto({ bucket: 'site-gallery', path: 'g/safari.jpg', file, gallery: { id: 'g', title: 'T' }, sortOrder: 2 }));
    return { erros, exibicao: await lado(versoes.display), miniatura: await lado(versoes.thumb) };
  });
  assert.deepEqual(medidas, { erros: [], exibicao: [2560, 1707, 'image/webp'], miniatura: [900, 600, 'image/webp'] });
  assert.deepEqual([...enviados.keys()].sort(), ['fotos/e/1-exibicao.webp', 'fotos/e/1-miniatura.webp', 'fotos/e/1.jpg', 'fotos/e/2-marca-exibicao.webp', 'fotos/e/2-marca-miniatura.webp', 'fotos/e/2-marca.jpg', 'fotos/e/3-faixa.jpg', 'site-gallery/g/1-exibicao.webp', 'site-gallery/g/1-miniatura.webp', 'site-gallery/g/1.jpg', 'site-gallery/g/safari.jpg']);
  const publica = `${API}/storage/v1/object/public`;
  assert.equal(linhas[0].display_url, `${publica}/site-gallery/g/1-exibicao.webp`);
  assert.equal(linhas[1].thumb_url, `${publica}/fotos/e/1-miniatura.webp`);
  assert.equal(linhas[3].thumb_url, undefined, 'a prova com faixa não pode ter versões');
  assert.equal(linhas[4].display_url, null);
  const cache = nome => enviados.get(nome).match(/name="cacheControl"\r\n\r\n(\d+)/)?.[1];
  assert.deepEqual(['site-gallery/g/1.jpg', 'site-gallery/g/1-miniatura.webp', 'fotos/e/1.jpg', 'fotos/e/1-exibicao.webp'].map(cache), ['31536000', '31536000', '3600', '3600']);
  assert.deepEqual(apagados, [['e/1.jpg', 'e/1-exibicao.webp', 'e/1-miniatura.webp']]);
  await context.close();
});
