import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/json'
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const digest = async (value: string) => Array.from(
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))),
  byte => byte.toString(16).padStart(2, '0')
).join('');

const escapeHtml = (value: unknown) => String(value ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#039;');
const paragraphs = (value: string) => escapeHtml(value).replace(/\r?\n/g, '<br>');

// Mesmo aspeto dos e-mails enviados por ensaio-notifications.
const emailShell = (content: string) => `<!doctype html><html><body style="margin:0;background:#0b0b0a;color:#dedbd4;font-family:Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0b0b0a;padding:28px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#151412;border:1px solid #302e2a;">
<tr><td style="padding:34px 36px;border-bottom:1px solid #302e2a;"><div style="font-family:Georgia,serif;font-size:24px;color:#f0ede6;">Rangel <em style="font-weight:300;">Santos</em></div><div style="margin-top:7px;font-family:monospace;font-size:10px;letter-spacing:2px;color:#8e8980;text-transform:uppercase;">Fotografia</div></td></tr>
<tr><td style="padding:36px;color:#bcb7ae;font-size:15px;line-height:1.75;">${content}</td></tr>
<tr><td style="padding:22px 36px;border-top:1px solid #302e2a;color:#777269;font-family:monospace;font-size:10px;letter-spacing:1px;">RANGEL SANTOS — FOTOGRAFIA</td></tr>
</table></td></tr></table></body></html>`;

// Sem isto, um programa podia chamar a função diretamente, sem passar pelo formulário.
async function validTurnstile(token: string, ip: string) {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY');
  if (!secret) return true;
  if (!token) return false;
  const form = new FormData();
  form.set('secret', secret); form.set('response', token);
  if (ip !== 'unknown') form.set('remoteip', ip);
  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form, signal: AbortSignal.timeout(8000) });
    return (await response.json()).success === true;
  } catch (error) {
    // Cloudflare em baixo: antes receber a mensagem do que perder um contacto. O limite por hora continua.
    console.error('Verificação humana indisponível:', error);
    return true;
  }
}

async function sendEmail(message: Record<string, unknown>) {
  const key = Deno.env.get('RESEND_API_KEY'), from = Deno.env.get('EMAIL_FROM');
  if (!key || !from) throw new Error('Envio de e-mail não configurado.');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, ...message })
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail?.message || `O serviço de e-mail respondeu ${response.status}.`);
  }
}

async function photographerEmail(db: any) {
  const configured = Deno.env.get('PHOTOGRAPHER_EMAIL');
  if (configured) return configured;
  const { data } = await db.from('site_settings').select('email').limit(1).maybeSingle();
  return data?.email || '';
}

// Os mesmos limites que o Admin mostra na janela de resposta.
const ATTACHMENT_NAME = /\.(jpe?g|png|webp|gif|pdf|txt|csv|docx?|xlsx?|pptx?)$/i;
function validAttachments(value: unknown) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || value.length > 5) return null;
  let total = 0;
  const files = [];
  for (const item of value) {
    const filename = String(item?.filename || '').trim(), content = item?.content;
    if (!ATTACHMENT_NAME.test(filename) || filename.length > 180 || typeof content !== 'string' || !content) return null;
    const bytes = content.length * 3 / 4;
    total += bytes;
    if (bytes > 5 * 1024 * 1024 + 3 || total > 8 * 1024 * 1024 + 15) return null;
    files.push({ filename, content });
  }
  return files;
}

async function replyToMessage(request: Request, body: Record<string, unknown>, db: any, url: string) {
  // O banco confirma a conta e o código de dois passos.
  const client = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') || '', {
    global: { headers: { Authorization: request.headers.get('Authorization') || '' } },
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: isAdmin } = await client.rpc('is_admin');
  if (isAdmin !== true) return reply({ ok: false, error: 'Acesso administrativo necessário.' }, 401);

  // Falhas abaixo seguem com 200 para o Admin conseguir mostrar o motivo.
  const text = String(body.reply_text || '').trim(), files = validAttachments(body.attachments);
  if (!text || text.length > 5000) return reply({ ok: false, error: 'Escreva uma resposta com até 5000 caracteres.' });
  if (!files) return reply({ ok: false, error: 'Anexos inválidos ou acima do limite.' });
  const { data: message } = await db.from('mensagens').select('id,email').eq('id', body.message_id).maybeSingle();
  if (!message?.email) return reply({ ok: false, error: 'Mensagem não encontrada.' });

  try {
    const replyTo = await photographerEmail(db);
    await sendEmail({
      to: [message.email],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject: 'Resposta à sua mensagem — Rangel Santos Fotografia',
      html: emailShell(`<p style="margin:0;">${paragraphs(text)}</p>`),
      text,
      ...(files.length ? { attachments: files } : {})
    });
  } catch (error) {
    console.error('Falha ao responder mensagem:', error);
    return reply({ ok: false, error: (error as Error)?.message || 'Falha no envio.' });
  }
  await db.from('mensagens').update({ lida: true }).eq('id', message.id);
  return reply({ ok: true });
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return reply({ ok: false }, 405);
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const pepper = Deno.env.get('CONTACT_RATE_LIMIT_PEPPER');
  if (!url || !key || !pepper || pepper.length < 32) return reply({ ok: false, error: 'Configuração segura incompleta.' }, 500);

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return reply({ ok: false, error: 'Dados inválidos.' }, 400); }
  if (body.action === 'reply') return replyToMessage(request, body, createClient(url, key), url);
  // Resposta neutra para robôs. Não grava mensagem nem evento de segurança.
  if (body.website) return reply({ ok: true });

  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown';
  if (!await validTurnstile(String(body.turnstileToken || ''), ip)) return reply({ ok: false, robot: true }, 400);
  const ipHash = await digest(`${pepper}:contact:${ip}`);
  const db = createClient(url, key);
  const since = new Date(Date.now() - 60 * 60e3).toISOString();
  const { count, error: countError } = await db.from('security_events').select('*', { head: true, count: 'exact' }).eq('event_type', 'contact_submit').eq('ip_hash', ipHash).gte('created_at', since);
  if (countError) return reply({ ok: false, error: 'Não foi possível validar o limite.' }, 500);
  if ((count || 0) >= 5) {
    await db.from('security_events').insert({ event_type: 'contact_submit', outcome: 'blocked', ip_hash: ipHash });
    return reply({ ok: false, rate_limited: true }, 429);
  }

  const nome = String(body.nome || '').trim(), email = String(body.email || '').trim(), mensagem = String(body.mensagem || '').trim(), tipo = String(body.tipo || '').trim();
  if (!nome || !email || !mensagem || nome.length > 120 || email.length > 254 || mensagem.length > 3000) return reply({ ok: false, error: 'Dados inválidos.' }, 400);
  const { error } = await db.from('mensagens').insert({ nome, email, tipo, mensagem });
  await db.from('security_events').insert({ event_type: 'contact_submit', outcome: error ? 'failure' : 'success', ip_hash: ipHash });
  if (error) return reply({ ok: false, error: 'Não foi possível guardar.' }, 500);

  // A mensagem já está guardada: uma falha no aviso não pode parecer erro a quem escreveu.
  let photographer = false;
  try {
    const to = await photographerEmail(db);
    if (to) {
      await sendEmail({
        to: [to],
        // Responder a este e-mail escreve direto a quem enviou o formulário.
        reply_to: email,
        subject: `Nova mensagem no site — ${nome.replace(/\s+/g, ' ')}`,
        html: emailShell(`<p style="margin-top:0;color:#f0ede6;font-family:Georgia,serif;font-size:27px;line-height:1.25;">Nova mensagem no site</p><p><strong style="color:#f0ede6;">${escapeHtml(nome)}</strong> · ${escapeHtml(email)}${tipo ? ` · ${escapeHtml(tipo)}` : ''}</p><p>${paragraphs(mensagem)}</p>`),
        text: `${nome} (${email})${tipo ? ` · ${tipo}` : ''}\n\n${mensagem}`
      });
      photographer = true;
    }
  } catch (notifyError) {
    console.error('Falha ao avisar o fotógrafo:', notifyError);
  }
  return reply({ ok: true, saved: true, notifications: { photographer, client: false } });
});
