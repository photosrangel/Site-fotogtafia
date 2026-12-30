/*
 * Percurso do cliente: entrar, escolher fotografias e receber as finais.
 * Tudo inventado: o navegador de teste só fala com respostas falsas, por isso não toca em clientes, fotos nem e-mails reais.
 * Precisa do Google Chrome e de `npm run build` antes. Correr com `npm test`.
 */
import { after, before, beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import sharp from 'sharp';

const PORT = 3987;
const SITE = `http://localhost:${PORT}`;
const API = 'https://teste.supabase.co';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
const supabaseLib = `${await readFile(new URL('../node_modules/@supabase/supabase-js/dist/umd/supabase.js', import.meta.url), 'utf8')}\nexport const createClient = supabase.createClient;`;
const zipLib = `export default class { files = []; file(name, blob) { this.files.push(name, blob); } generateAsync() { return new Blob(this.files); } }`;
const turnstileLib = `window.turnstile = { avisos: {}, render(el, o) { this.avisos[el] = o.callback; return el; }, reset() {}, execute(el) { setTimeout(() => this.avisos[el]('ficha-de-teste')); } };`;
const jpeg = await sharp({ create: { width: 60, height: 90, channels: 3, background: '#864' } }).jpeg().toBuffer();
const jpegLeve = await sharp({ create: { width: 20, height: 30, channels: 3, background: '#468' } }).jpeg().toBuffer();

let server, browser, context, page, pedidos, estranhos, erros, responder;
const fotos = (sufixo = '') => [1, 2, 3].map(id => ({ id: `f${id}`, url: `${API}/fotos/${id}${sufixo}.jpg`, selecionada: false }));
const ensaio = (status, extra) => ({ id: 'e1', titulo: 'Ensaio de Teste', status, fotos: fotos(), ...extra });

before(async () => {
  server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(PORT)], { cwd: new URL('..', import.meta.url), stdio: 'ignore' });
  for (let i = 0; ; i += 1) {
    if (server.exitCode !== null || i > 60) throw new Error('O site de teste não arrancou. Correr primeiro npm run build.');
    if (await fetch(`${SITE}/legacy/area-cliente.html`).then(r => r.ok, () => false)) break;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => { await browser?.close(); server?.kill(); });

beforeEach(async () => {
  pedidos = []; estranhos = []; erros = [];
  responder = {};
  context = await browser.newContext({ acceptDownloads: true, reducedMotion: 'reduce' });
  await context.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname.endsWith('/supabase-config.js')) return route.fulfill({ contentType: 'text/javascript', body: `export const SUPABASE_URL='${API}';export const SUPABASE_ANON_KEY='teste';export const TURNSTILE_SITE_KEY='teste';` });
    if (url.origin === SITE || !url.protocol.startsWith('http')) return route.continue();
    if (url.hostname === 'cdn.jsdelivr.net') return route.fulfill({ contentType: 'text/javascript', headers: CORS, body: url.pathname.includes('jszip') ? zipLib : supabaseLib });
    if (url.hostname === 'challenges.cloudflare.com') return route.fulfill({ contentType: 'text/javascript', body: turnstileLib });
    if (url.origin !== API) { if (!url.hostname.startsWith('fonts.') && !url.pathname.includes('/public/site-gallery/')) estranhos.push(url.href); return route.abort(); }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (url.pathname.startsWith('/fotos/')) {
      const [status, body] = responder.foto?.(url.pathname) || [200, jpeg];
      return route.fulfill({ status, headers: CORS, contentType: 'image/jpeg', body });
    }
    if (request.method() !== 'POST') return route.fulfill({ headers: CORS, json: [] });
    const body = request.postDataJSON();
    const nome = url.pathname.endsWith('/client-access') ? body.action : url.pathname.split('/').pop();
    pedidos.push({ nome, body });
    const [status, json] = responder[nome]?.(body) || [200, {}];
    return route.fulfill({ status, headers: CORS, json });
  });
  page = await context.newPage();
  page.on('pageerror', error => erros.push(error.message));
});
afterEach(async () => {
  await context.close();
  assert.deepEqual(estranhos, [], 'pedidos inesperados para fora');
  assert.deepEqual(erros, [], 'erros na página');
});

async function entrar(resposta, status = 200) {
  responder.login = () => [status, resposta];
  await page.goto(`${SITE}/area-cliente`);
  await page.fill('#input-slug', 'ensaio-de-teste');
  await page.fill('#input-codigo', 'codigo-de-teste');
  await page.click('#client-access-submit');
}
const texto = (seletor, esperado) => page.locator(seletor, { hasText: esperado }).waitFor({ timeout: 8000 });
const pedido = nome => pedidos.filter(p => p.nome === nome);

test('entrada: código errado, galeria vencida e tentativas a mais não abrem a galeria', async () => {
  for (const [resposta, status, mensagem] of [
    [{ erro: 'x' }, 401, 'Link ou código inválido'],
    [{ erro: 'x', expirada: true }, 401, 'O prazo desta galeria terminou'],
    [{ erro: 'x', rate_limited: true }, 429, 'Muitas tentativas']
  ]) {
    await entrar(resposta, status);
    await texto('#acesso-msg', mensagem);
    assert.equal(await page.locator('#galeria-screen').isVisible(), false);
  }
  assert.deepEqual(pedido('login')[0].body, { action: 'login', slug: 'ensaio-de-teste', codigo: 'codigo-de-teste', turnstileToken: 'ficha-de-teste' });
});

test('seleção: guarda só as fotos escolhidas e avisa depois', async () => {
  responder.salvar_selecao = () => [200, { status: 'selecao_finalizada' }];
  await entrar(ensaio('aguardando_selecao'));
  await page.locator('.foto-selecionavel').nth(2).waitFor();

  await page.click('#btn-salvar-selecao');
  await texto('#selecao-msg', 'Selecione pelo menos uma');

  for (const indice of [0, 1, 2, 1]) await page.locator('.check-box').nth(indice).click();
  await page.click('#btn-salvar-selecao');
  await texto('#selection-confirm-count', '2 fotografias selecionadas');
  assert.equal(pedido('salvar_selecao').length, 0, 'gravou antes da confirmação');
  await page.click('#btn-confirmar-selecao');
  await texto('#conteudo-galeria', 'Seleção confirmada');

  assert.deepEqual(pedido('salvar_selecao').map(p => p.body), [{ p_ensaio_id: 'e1', p_codigo: 'codigo-de-teste', p_foto_ids: ['f1', 'f3'] }]);
  assert.equal(pedido('ensaio-notifications')[0].body.action, 'selection_finalized');
});

test('seleção: continua válida se o e-mail falhar, e pode repetir se a gravação falhar', async () => {
  let tentativas = 0;
  responder.salvar_selecao = () => [200, (tentativas += 1) === 1 ? { erro: 'Falha de teste' } : { status: 'selecao_finalizada' }];
  responder['ensaio-notifications'] = () => [500, { error: 'e-mail em baixo' }];
  await entrar(ensaio('aguardando_selecao'));
  await page.locator('.check-box').first().click();
  await page.click('#btn-salvar-selecao');
  await page.click('#btn-confirmar-selecao');
  await texto('#selection-confirm-msg', 'Falha de teste');
  assert.equal(pedido('ensaio-notifications').length, 0, 'avisou sem ter gravado');
  await page.click('#btn-confirmar-selecao');
  await texto('#conteudo-galeria', 'Seleção confirmada');
});

test('entrega: baixa uma foto e o ZIP com todas', async () => {
  await entrar(ensaio('fotos_disponiveis'));
  const [foto] = await Promise.all([page.waitForEvent('download'), page.locator('[data-final-download]').first().click()]);
  assert.equal(foto.suggestedFilename(), 'foto-1.jpg');
  assert.deepEqual(await readFile(await foto.path()), jpeg);
  const [zip] = await Promise.all([page.waitForEvent('download'), page.click('#btn-baixar-tudo')]);
  assert.equal(zip.suggestedFilename(), 'fotos-rangel-santos.zip');
  const conteudo = (await readFile(await zip.path())).toString('latin1');
  assert.deepEqual(conteudo.match(/foto-\d\.jpg/g), ['foto-1.jpg', 'foto-2.jpg', 'foto-3.jpg']);
});

test('entrega: página aberta há mais de 1 hora renova os endereços, e nunca guarda um erro como foto', async () => {
  let vencido = false;
  responder.foto = path => vencido && !path.includes('-novo') ? [400, 'vencido'] : [200, jpeg];
  responder.refresh = () => [200, { fotos: fotos('-novo') }];
  await entrar(ensaio('fotos_disponiveis'));
  await page.locator('[data-final-download]').first().waitFor();
  vencido = true;
  const [foto] = await Promise.all([page.waitForEvent('download'), page.locator('[data-final-download]').first().click()]);
  assert.deepEqual(await readFile(await foto.path()), jpeg);

  responder.foto = () => [400, 'vencido'];
  responder.refresh = () => [401, { erro: 'x', expirada: true }];
  let descargas = 0;
  page.on('download', () => { descargas += 1; });
  await page.locator('[data-final-download]').nth(1).click();
  await texto('#baixar-tudo-msg', 'O prazo desta galeria terminou');
  assert.equal(descargas, 0);
});

test('versões leves: a grade usa a miniatura, a ampliada usa a exibição e o download entrega o original', async () => {
  const pedidas = [];
  const leves = (sufixo = '') => fotos(sufixo).map(f => ({ ...f, thumb_url: `${API}/fotos/mini-${f.id}${sufixo}.jpg`, display_url: `${API}/fotos/exibe-${f.id}${sufixo}.jpg` }));
  let vencido = false;
  responder.foto = path => { pedidas.push(path); return vencido && !path.includes('-novo') ? [400, 'vencido'] : [200, path.includes('mini') || path.includes('exibe') ? jpegLeve : jpeg]; };
  responder.refresh = () => [200, { fotos: leves('-novo') }];
  await entrar(ensaio('fotos_disponiveis', { fotos: leves() }));
  await page.waitForFunction(() => { const i = document.querySelector('#conteudo-galeria img[alt="Foto final 1"]'); return i?.complete && i.naturalWidth > 0; });
  assert.ok(pedidas.length && pedidas.every(path => path.includes('mini-')), `a grade pediu ${pedidas}`);

  const [foto] = await Promise.all([page.waitForEvent('download'), page.locator('[data-final-download]').first().click()]);
  assert.deepEqual(await readFile(await foto.path()), jpeg);

  // Endereços vencidos com a página aberta: a ampliada renova-os sozinha.
  vencido = true;
  await page.locator('#conteudo-galeria img[alt="Foto final 2"]').click();
  await page.waitForFunction(() => { const i = document.querySelector('img[alt="Foto final ampliada"]'); return i?.src.includes('exibe-f2-novo') && i.complete && i.naturalWidth > 0; }, null, { timeout: 8000 });
});
