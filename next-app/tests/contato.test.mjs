/* Formulário de contacto e a sua função, com respostas falsas: nada é gravado nem enviado. */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { chromium } from 'playwright-core';

const PORT = 3989, SITE = `http://localhost:${PORT}`;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
let server, browser;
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

// `modo`: o que a verificação responde. `resposta`: o que a função responde.
async function enviar(modo, resposta = [200, { ok: true }]) {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const pedidos = [], erros = [], pedidosDaVerificacao = [];
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.hostname === 'challenges.cloudflare.com') {
      pedidosDaVerificacao.push(url.href);
      if (modo === 'bloqueada') return route.abort();
      return route.fulfill({ contentType: 'text/javascript', body: `window.turnstile={n:0,remove(){},render(el,o){const f='ficha-'+(++this.n);setTimeout(()=>{if('${modo}'==='falha')return o['error-callback']('300010');if('${modo}'==='clique'){o['before-interactive-callback']();el.innerHTML='<button type=button id=caixa style="height:65px">Confirmar</button>';el.firstChild.onclick=()=>{el.innerHTML='';o.callback(f)};return}o.callback(f)});return f}};` });
    }
    if (url.pathname === '/functions/v1/contact-notifications') {
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      pedidos.push(request.postDataJSON());
      return route.fulfill({ status: resposta[0], headers: CORS, json: resposta[1] });
    }
    return url.origin === SITE && !url.pathname.startsWith('/foto/') ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  page.on('pageerror', error => erros.push(error.message));
  await page.goto(`${SITE}/contato`);
  await page.locator('html[data-react-hydrated]').waitFor();
  assert.equal(pedidosDaVerificacao.length, 0, 'só carrega quando se começa a preencher');
  await page.fill('#nome', 'Teste'); await page.fill('#email', 'teste@example.com'); await page.fill('#mensagem', 'Mensagem de teste');
  await page.click('#contato-form button[type=submit]');
  if (modo === 'clique') { await page.locator('.verificacao.visivel').waitFor(); assert.equal(pedidos.length, 0); await page.click('#caixa'); }
  await page.locator('.msg:not(:empty)').waitFor();
  const fim = { pedidos, page, aviso: await page.textContent('.msg'), mensagem: await page.inputValue('#mensagem') };
  assert.deepEqual(erros, []);
  return { ...fim, fechar: () => context.close() };
}

test('formulário: envia a ficha da verificação, também quando pede um clique', async () => {
  for (const modo of ['certa', 'clique']) {
    const r = await enviar(modo);
    assert.match(r.aviso, /Mensagem enviada/);
    assert.equal(r.pedidos.length, 1); assert.equal(r.pedidos[0].turnstileToken, 'ficha-1');
    assert.equal(r.mensagem, '');
    await r.fechar();
  }
});

test('formulário: sem verificação não envia, avisa e não apaga o que foi escrito', async () => {
  for (const [modo, resposta, pedidos] of [['bloqueada', undefined, 0], ['falha', undefined, 0], ['certa', [400, { ok: false, robot: true }], 1]]) {
    const r = await enviar(modo, resposta);
    assert.match(r.aviso, /verificação de segurança/);
    assert.equal(r.pedidos.length, pedidos); assert.equal(r.mensagem, 'Mensagem de teste');
    if (pedidos) { // a segunda tentativa usa uma ficha nova
      await r.page.click('#contato-form button[type=submit]');
      await r.page.waitForFunction(() => !document.querySelector('#contato-form button[type=submit]').disabled);
      assert.equal(r.pedidos[1].turnstileToken, 'ficha-2');
    }
    await r.fechar();
  }
});

test('função: só grava e avisa depois da verificação', async () => {
  const fonte = await readFile(new URL('../../supabase/functions/contact-notifications/index.ts', import.meta.url), 'utf8');
  const gravados = [], emails = [], env = { SUPABASE_URL: 'x', SUPABASE_SERVICE_ROLE_KEY: 'x', CONTACT_RATE_LIMIT_PEPPER: 'x'.repeat(32), TURNSTILE_SECRET_KEY: 'segredo', RESEND_API_KEY: 'x', EMAIL_FROM: 'x', PHOTOGRAPHER_EMAIL: 'foto@example.com' };
  let atender, cloudflare, consultas = 0;
  const falso = { env: { get: nome => env[nome] }, serve: fn => { atender = fn; } };
  const tabela = nome => { consultas += 1; const q = { select: () => q, eq: () => q, gte: async () => ({ count: 0 }), insert: async linha => { gravados.push([nome, linha]); return {}; } }; return q; };
  const fetchFalso = async (url, opcoes) => {
    if (url.includes('resend')) { emails.push(opcoes); return Response.json({}); }
    assert.match(url, /siteverify$/); assert.equal(opcoes.body.get('secret'), 'segredo');
    if (cloudflare === 'em baixo') throw new Error('sem rede');
    return Response.json({ success: opcoes.body.get('response') === 'boa' });
  };
  new Function('Deno', 'createClient', 'fetch', 'console', stripTypeScriptTypes(fonte.replace(/^import .*$/m, '')))(falso, () => ({ from: tabela, rpc: async () => ({ data: false }) }), fetchFalso, { error() {} });
  const chamar = async extra => { const r = await atender(new Request('http://x', { method: 'POST', body: JSON.stringify({ nome: 'T', email: 't@example.com', mensagem: 'M', ...extra }) })); return [r.status, await r.json()]; };

  for (const extra of [{}, { turnstileToken: 'falsa' }]) assert.deepEqual(await chamar(extra), [400, { ok: false, robot: true }]);
  assert.deepEqual([consultas, emails.length], [0, 0], 'um robô não chega à base de dados');
  assert.deepEqual(await chamar({ website: 'x' }), [200, { ok: true }]); assert.equal(consultas, 0);
  assert.equal((await chamar({ action: 'reply' }))[0], 401); // a resposta do Admin não passa pela verificação
  assert.equal((await chamar({ turnstileToken: 'boa' }))[1].saved, true);
  cloudflare = 'em baixo';
  assert.equal((await chamar({}))[0], 400);
  assert.equal((await chamar({ turnstileToken: 'qualquer' }))[1].saved, true);
  assert.equal(gravados.filter(([nome]) => nome === 'mensagens').length, 2); assert.equal(emails.length, 2);
});
