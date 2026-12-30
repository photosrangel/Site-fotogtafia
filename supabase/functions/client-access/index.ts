import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const escapeHtml = (value: unknown) => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
const requestIp = (req: Request) => req.headers.get('cf-connecting-ip')?.trim() || req.headers.get('x-real-ip')?.trim() || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';

async function sha256(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

async function validTurnstile(token: string, ip: string) {
  const secret = Deno.env.get('TURNSTILE_SECRET_KEY');
  if (!secret) return true;
  if (!token) return false;
  const form = new FormData();
  form.set('secret', secret); form.set('response', token);
  if (ip !== 'unknown') form.set('remoteip', ip);
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
  return (await response.json()).success === true;
}

function storagePath(url: string, bucket: string) {
  try {
    const pathname = new URL(url).pathname;
    for (const marker of [`/storage/v1/object/public/${bucket}/`, `/storage/v1/object/sign/${bucket}/`, `/storage/v1/object/authenticated/${bucket}/`]) {
      const index = pathname.indexOf(marker);
      if (index !== -1) return decodeURIComponent(pathname.slice(index + marker.length));
    }
  } catch { /* URL inválido */ }
  return null;
}

type Photo = { id: string; url?: string; display_url?: string | null; thumb_url?: string | null };
const LINK_SECONDS = 3600;
const MIN_SECONDS_LEFT = 20 * 60;

// Endereços temporários (1 hora). Enquanto um endereço tiver mais de 20 minutos pela frente é reutilizado,
// para o navegador e a CDN não voltarem a buscar a mesma foto. O acesso já foi confirmado antes de chegar aqui.
async function photoLinks(db: any, ensaioId: string, paths: string[]) {
  const links = new Map<string, string>();
  const reusable = new Date(Date.now() + MIN_SECONDS_LEFT * 1000).toISOString();
  const { data: saved } = await db.from('signed_photo_links').select('path,url').eq('ensaio_id', ensaioId).gt('expires_at', reusable);
  const wanted = new Set(paths);
  for (const item of saved || []) if (wanted.has(item.path)) links.set(item.path, item.url);

  const missing = [...wanted].filter(path => !links.has(path));
  // Contado antes de assinar: o registo nunca promete mais tempo do que o endereço tem.
  const expires_at = new Date(Date.now() + LINK_SECONDS * 1000).toISOString();
  const rows: Array<Record<string, string>> = [];
  for (let i = 0; i < missing.length; i += 500) {
    const part = missing.slice(i, i + 500);
    const { data: signed, error } = await db.storage.from('fotos').createSignedUrls(part, LINK_SECONDS);
    if (error || !signed || signed.length !== part.length) return null;
    signed.forEach((item: any, index: number) => {
      if (!item?.signedUrl) return;
      links.set(part[index], item.signedUrl);
      rows.push({ ensaio_id: ensaioId, path: part[index], url: item.signedUrl, expires_at });
    });
  }
  if (rows.length) {
    const { error } = await db.from('signed_photo_links').upsert(rows, { onConflict: 'ensaio_id,path' });
    if (error) console.error('signed_photo_links:', error.message);
  }
  return links;
}

// Devolve as fotos com endereços temporários: o original (para baixar) e, se existirem, as versões leves. Null se falhar.
async function signPhotos(db: any, ensaioId: string, photos: Photo[]) {
  if (!photos.length) return [];
  const { data: versions } = await db.from('fotos').select('id,display_url,thumb_url').eq('ensaio_id', ensaioId);
  const versionsById = new Map<string, Photo>((versions || []).map((item: Photo) => [item.id, item]));
  const items = photos.map(photo => {
    const light = versionsById.get(photo.id);
    return { photo, url: storagePath(photo.url || '', 'fotos'), display_url: storagePath(light?.display_url || '', 'fotos'), thumb_url: storagePath(light?.thumb_url || '', 'fotos') };
  });
  if (items.some(item => !item.url)) return null;
  const links = await photoLinks(db, ensaioId, items.flatMap(item => [item.url, item.display_url, item.thumb_url]).filter(Boolean) as string[]);
  if (!links || items.some(item => !links.has(item.url!))) return null;
  const link = (path: string | null) => (path && links.get(path)) || null;
  return items.map(({ photo, ...paths }) => ({ ...photo, url: link(paths.url)!, display_url: link(paths.display_url), thumb_url: link(paths.thumb_url) }));
}

function premiumEmail(name: string | null, sessions: Array<{ titulo: string; slug: string; url: string }>) {
  const cards = sessions.map(session => `<div style="margin:18px 0;padding:22px;border:1px solid #39352f;border-radius:14px;background:#151513"><div style="color:#a89b84;font-size:11px;letter-spacing:1.6px;text-transform:uppercase">Galeria privada</div><h2 style="margin:8px 0 14px;color:#f4f0e8;font-family:Georgia,serif;font-weight:400">${escapeHtml(session.titulo)}</h2><p style="margin:0 0 18px;color:#d8d1c5">Seu login: <strong style="color:#fff">${escapeHtml(session.slug)}</strong></p><a href="${escapeHtml(session.url)}" style="display:inline-block;padding:13px 22px;border-radius:999px;background:#f4f0e8;color:#111;text-decoration:none;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase">Criar nova senha</a></div>`).join('');
  return `<!doctype html><html><body style="margin:0;background:#0b0b0a;color:#f4f0e8;font-family:Arial,sans-serif"><div style="max-width:620px;margin:auto;padding:42px 22px"><div style="font-family:Georgia,serif;font-size:24px">Rangel Santos <span style="color:#a89b84;font-size:15px">Fotografia</span></div><div style="height:1px;background:#34312c;margin:22px 0 32px"></div><p style="color:#a89b84;font-size:11px;letter-spacing:2px;text-transform:uppercase">Recuperação de acesso</p><h1 style="font-family:Georgia,serif;font-size:38px;font-weight:400;margin:10px 0 18px">Olá${name ? `, ${escapeHtml(name)}` : ''}.</h1><p style="color:#d8d1c5;line-height:1.7">Recebemos um pedido para recuperar o acesso à sua galeria. Consulte o seu login e escolha uma nova senha.</p>${cards}<p style="color:#8f8779;font-size:13px;line-height:1.6">Cada link é válido por 30 minutos e pode ser usado uma única vez. Se não fez este pedido, ignore esta mensagem.</p><div style="height:1px;background:#34312c;margin:32px 0 20px"></div><p style="color:#756e63;font-size:12px">Rangel Santos Fotografia · As suas memórias, preservadas com cuidado.</p></div></body></html>`;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return reply({ erro: 'Método não permitido.' }, 405);
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const pepper = Deno.env.get('CLIENT_ACCESS_RATE_LIMIT_PEPPER');
  if (!supabaseUrl || !serviceKey || !pepper || pepper.length < 32) return reply({ erro: 'Não foi possível verificar o acesso agora.' }, 500);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ erro: 'Acesso inválido.' }, 400); }
  const action = String(body.action || 'login');
  const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
  const codigo = typeof body.codigo === 'string' ? body.codigo.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';
  const ip = requestIp(req);
  const subject = action === 'forgot' ? email : action === 'reset' ? token : slug.toLowerCase();
  const ipHash = await sha256(`${pepper}:ip:${ip}`);
  const pairHash = await sha256(`${pepper}:pair:${ip}:${subject}`);
  const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  if (action === 'download') {
    const kind = body.kind === 'zip' ? 'zip' : 'photo';
    const filename = typeof body.filename === 'string' ? body.filename.slice(0, 180) : '';
    const count = Math.max(1, Math.min(10000, Number(body.count) || 1));
    if (!slug || !codigo) return reply({ erro: 'Acesso inválido.' }, 401);
    const { data: access, error: accessError } = await db.rpc('client_access_login_internal', { p_slug: slug, p_codigo: codigo, p_ip_hash: ipHash, p_pair_hash: pairHash });
    if (accessError || access?.erro || access?.rate_limited) return reply({ erro: 'Acesso inválido.' }, 401);
    const detail = kind === 'zip'
      ? `A cliente baixou o arquivo ZIP completo com ${count} fotografia${count === 1 ? '' : 's'}.`
      : `A cliente baixou a fotografia ${filename || 'individual'}.`;
    await db.from('security_events').insert({ event_type: kind === 'zip' ? 'client_download_zip' : 'client_download_photo', outcome: 'success', ip_hash: ipHash, subject_hash: pairHash });
    await db.from('admin_activity').insert({ activity_type: kind === 'zip' ? 'client_download_zip' : 'client_download_photo', title: kind === 'zip' ? `ZIP baixado — ${access?.titulo || slug}` : `Foto baixada — ${access?.titulo || slug}`, detail, entity_type: 'ensaio', entity_id: String(access?.id || ''), severity: 'success', metadata: { kind, filename: filename || null, count } });
    const { data: existingReview } = await db.from('session_reviews').select('id').eq('session_id', String(access?.id || '')).maybeSingle();
    const { data: settings } = await db.from('site_settings').select('google_review_url').limit(1).maybeSingle();
    return reply({ ok: true, show_review: !existingReview?.id, google_review_url: settings?.google_review_url || '' });
  }

  // A galeria ficou aberta mais de 1 hora: confirma o acesso outra vez e renova os endereços.
  if (action === 'refresh') {
    if (!slug || !codigo) return reply({ erro: 'Acesso inválido.' }, 401);
    const { data: access, error: accessError } = await db.rpc('client_access_login_internal', { p_slug: slug, p_codigo: codigo, p_ip_hash: ipHash, p_pair_hash: pairHash });
    if (accessError) return reply({ erro: 'Não foi possível verificar o acesso agora.' }, 500);
    if (access?.erro) return reply(access, access.rate_limited ? 429 : 401);
    const fotos = await signPhotos(db, String(access?.id || ''), access?.fotos || []);
    if (!fotos) return reply({ erro: 'Não foi possível carregar as fotografias agora.' }, 500);
    return reply({ fotos: fotos.map(({ id, url, display_url, thumb_url }) => ({ id, url, display_url, thumb_url })) });
  }

  if (action === 'review') {
    const stars = Math.round(Number(body.stars));
    const feedbackText = typeof body.feedbackText === 'string' ? body.feedbackText.trim().slice(0, 2000) : '';
    if (!slug || !codigo || stars < 1 || stars > 5) return reply({ erro: 'Avaliação inválida.' }, 400);
    const { data: access, error: accessError } = await db.rpc('client_access_login_internal', { p_slug: slug, p_codigo: codigo, p_ip_hash: ipHash, p_pair_hash: pairHash });
    if (accessError || access?.erro || access?.rate_limited) return reply({ erro: 'Acesso inválido.' }, 401);
    const { error: reviewError } = await db.from('session_reviews').upsert({ session_id: String(access.id), stars, feedback_text: feedbackText || null }, { onConflict: 'session_id', ignoreDuplicates: true });
    if (reviewError) return reply({ erro: 'Não foi possível guardar a avaliação.' }, 500);
    await db.from('admin_activity').insert({ activity_type: 'client_review_received', title: `Nova avaliação — ${access?.titulo || slug}`, detail: `${stars} estrela${stars === 1 ? '' : 's'}${feedbackText ? ' · comentário recebido' : ''}.`, entity_type: 'ensaio', entity_id: String(access.id), severity: 'success', metadata: { stars } });
    return reply({ ok: true });
  }

  if (action === 'review-dismissed') {
    if (!slug || !codigo) return reply({ erro: 'Acesso inválido.' }, 401);
    const { data: access, error: accessError } = await db.rpc('client_access_login_internal', { p_slug: slug, p_codigo: codigo, p_ip_hash: ipHash, p_pair_hash: pairHash });
    if (accessError || access?.erro || access?.rate_limited) return reply({ erro: 'Acesso inválido.' }, 401);
    const { data: existingReview } = await db.from('session_reviews').select('id').eq('session_id', String(access.id)).maybeSingle();
    if (!existingReview?.id) await db.from('admin_activity').insert({ activity_type: 'client_review_dismissed', title: `Avaliação não respondida — ${access?.titulo || slug}`, detail: 'A cliente fechou o convite sem enviar uma avaliação. O convite será mostrado novamente no próximo download.', entity_type: 'ensaio', entity_id: String(access.id), severity: 'info' });
    return reply({ ok: true });
  }

  if (!await validTurnstile(String(body.turnstileToken || ''), ip)) return reply({ erro: 'Confirme que não é um robô.' }, 400);

  if (action === 'forgot') {
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) return reply({ erro: 'Informe um e-mail válido.' }, 400);
    const since = new Date(Date.now() - 60 * 60e3).toISOString();
    const { count } = await db.from('security_events').select('*', { head: true, count: 'exact' }).eq('event_type', 'client_access_recovery').eq('ip_hash', ipHash).gte('created_at', since);
    if ((count || 0) >= 3) return reply({ message: 'Aguarde antes de fazer um novo pedido.', rate_limited: true }, 429);
    const { data } = await db.from('ensaios').select('id,cliente_nome,titulo,slug,expires_at').eq('cliente_email', email);
    const active = (data || []).filter(session => !session.expires_at || new Date(session.expires_at) > new Date());
    const links: Array<{ titulo: string; slug: string; url: string }> = [];
    for (const session of active) {
      await db.from('client_recovery_tokens').delete().eq('ensaio_id', String(session.id)).is('used_at', null);
      const raw = randomToken();
      const { error } = await db.from('client_recovery_tokens').insert({ ensaio_id: String(session.id), token_hash: await sha256(raw), expires_at: new Date(Date.now() + 30 * 60e3).toISOString() });
      if (!error) links.push({ titulo: session.titulo, slug: session.slug, url: `${(Deno.env.get('SITE_URL') || 'https://www.photosrangel.pt').replace(/\/$/, '')}/area-cliente?recuperar=${encodeURIComponent(raw)}` });
    }
    const resendKey = Deno.env.get('RESEND_API_KEY');
    if (resendKey && links.length) {
      const response = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: Deno.env.get('EMAIL_FROM') || 'Rangel Santos Fotografia <onboarding@resend.dev>', to: [email], subject: 'Recupere o acesso à sua galeria privada', html: premiumEmail(active[0].cliente_nome, links) }) });
      if (!response.ok) console.error('recovery email:', await response.text());
    }
    await db.from('security_events').insert({ event_type: 'client_access_recovery', outcome: 'success', ip_hash: ipHash, subject_hash: pairHash });
    for (const session of active) {
      await db.from('admin_activity').insert({
        activity_type: 'client_recovery_requested',
        title: `Recuperação solicitada — ${session.titulo}`,
        detail: 'A cliente solicitou por e-mail os dados de acesso à galeria.',
        entity_type: 'ensaio', entity_id: String(session.id), severity: 'info',
      });
    }
    return reply({ message: 'Se o e-mail estiver associado a uma galeria ativa, enviaremos os dados de acesso.' });
  }

  if (action === 'reset') {
    if (token.length < 32 || token.length > 200 || newPassword.length < 6 || newPassword.length > 64) return reply({ erro: 'Link inválido ou nova senha fora do tamanho permitido.' }, 400);
    const tokenHash = await sha256(token);
    const { data: recovery } = await db.from('client_recovery_tokens').select('ensaio_id').eq('token_hash', tokenHash).is('used_at', null).maybeSingle();
    const { data: changed, error } = await db.rpc('reset_client_gallery_password', { p_token_hash: tokenHash, p_new_password: newPassword });
    if (error) { console.error('password reset:', error.message); return reply({ erro: 'Não foi possível alterar a senha agora.' }, 500); }
    if (!changed) return reply({ erro: 'Este link é inválido ou já expirou.' }, 400);
    await db.from('security_events').insert({ event_type: 'client_password_reset', outcome: 'success', ip_hash: ipHash, subject_hash: pairHash });
    if (recovery?.ensaio_id) {
      const { data: session } = await db.from('ensaios').select('titulo').eq('id', recovery.ensaio_id).maybeSingle();
      await db.from('admin_activity').insert({
        activity_type: 'client_password_changed',
        title: `Senha alterada — ${session?.titulo || 'Ensaio'}`,
        detail: 'A cliente criou uma nova senha usando o link seguro de recuperação.',
        entity_type: 'ensaio', entity_id: String(recovery.ensaio_id), severity: 'success',
      });
    }
    return reply({ message: 'Senha alterada com sucesso. Já pode entrar na sua galeria.' });
  }

  if (!slug || !codigo || slug.length > 160 || codigo.length > 160) return reply({ erro: 'Acesso inválido.' }, 400);
  const { data, error } = await db.rpc('client_access_login_internal', { p_slug: slug, p_codigo: codigo, p_ip_hash: ipHash, p_pair_hash: pairHash });
  if (error) return reply({ erro: 'Não foi possível verificar o acesso agora.' }, 500);
  if (data?.rate_limited) return new Response(JSON.stringify(data), { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Retry-After': String(Math.max(1, Number(data.retry_after) || 1800)) } });
  if (data?.erro) return reply(data, 401);
  const { data: sessionMeta } = await db.from('ensaios')
    .select('delivered_at,publicado_em,expires_at,expiry_days,selected_photo_numbers,selection_completed_at,review_prompted_at')
    .eq('id', data.id).maybeSingle();
  if (sessionMeta) Object.assign(data, sessionMeta);
  const { data: publicSettings } = await db.from('site_settings').select('google_review_url').limit(1).maybeSingle();
  data.google_review_url = publicSettings?.google_review_url || '';
  data.fotos = await signPhotos(db, String(data.id), Array.isArray(data?.fotos) ? data.fotos : []);
  if (!data.fotos) return reply({ erro: 'Não foi possível carregar as fotografias agora.' }, 500);
  const accessDetail = ['fotos_disponiveis', 'entregue'].includes(String(data?.status))
    ? 'A cliente entrou e visualizou as fotografias finais.'
    : ['aguardando_selecao'].includes(String(data?.status))
      ? 'A cliente entrou e visualizou as provas; a seleção ainda não foi finalizada.'
      : 'A cliente entrou na galeria privada.';
  await db.from('admin_activity').insert({
    activity_type: 'client_gallery_accessed',
    title: `Acesso da cliente — ${data?.titulo || slug}`,
    detail: accessDetail,
    entity_type: 'ensaio', entity_id: String(data?.id || ''), severity: 'info',
    metadata: { session_status: data?.status || null },
  });
  return reply(data);
});
