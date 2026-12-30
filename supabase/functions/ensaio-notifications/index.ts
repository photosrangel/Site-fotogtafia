import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || ''
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') || ''
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY') || ''
const EMAIL_FROM = Deno.env.get('EMAIL_FROM') || ''
const PHOTOGRAPHER_EMAIL = Deno.env.get('PHOTOGRAPHER_EMAIL') || ''
const SITE_URL = (Deno.env.get('SITE_URL') || 'https://photosrangel.pt').replace(/\/$/, '')

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

function firstName(name: unknown) {
  return String(name || '').trim().split(/\s+/)[0] || 'Cliente'
}

function emailShell(content: string) {
  return `<!doctype html>
  <html><body style="margin:0;background:#0b0b0a;color:#dedbd4;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#0b0b0a;padding:28px 12px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:620px;background:#151412;border:1px solid #302e2a;">
          <tr><td style="padding:34px 36px;border-bottom:1px solid #302e2a;">
            <div style="font-family:Georgia,serif;font-size:24px;color:#f0ede6;">Rangel <em style="font-weight:300;">Santos</em></div>
            <div style="margin-top:7px;font-family:monospace;font-size:10px;letter-spacing:2px;color:#8e8980;text-transform:uppercase;">Fotografia</div>
          </td></tr>
          <tr><td style="padding:36px;color:#bcb7ae;font-size:15px;line-height:1.75;">${content}</td></tr>
          <tr><td style="padding:22px 36px;border-top:1px solid #302e2a;color:#777269;font-family:monospace;font-size:10px;letter-spacing:1px;">RANGEL SANTOS — FOTOGRAFIA</td></tr>
        </table>
      </td></tr>
    </table>
  </body></html>`
}

function button(label: string, url: string) {
  return `<p style="margin:28px 0 8px;"><a href="${escapeHtml(url)}" style="display:inline-block;background:#dedbd4;color:#0b0b0a;text-decoration:none;padding:13px 20px;font-family:monospace;font-size:11px;letter-spacing:1px;text-transform:uppercase;">${escapeHtml(label)}</a></p>`
}

async function sendEmail({ to, subject, html, text }: { to: string; subject: string; html: string; text: string }) {
  if (!RESEND_API_KEY) throw new Error('RESEND_API_KEY não configurada.')
  if (!EMAIL_FROM) throw new Error('EMAIL_FROM não configurado.')
  if (!to) throw new Error('Destinatário não informado.')

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, html, text }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data?.message || data?.error || `Resend respondeu ${response.status}`)
  return data
}

async function getPhotographerEmail() {
  if (PHOTOGRAPHER_EMAIL) return PHOTOGRAPHER_EMAIL
  const { data } = await admin.from('site_settings').select('email').limit(1).maybeSingle()
  return data?.email || ''
}

async function requireAdmin(req: Request) {
  const authHeader = req.headers.get('Authorization') || ''
  if (!authHeader.startsWith('Bearer ')) return null
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await client.auth.getUser()
  const user = error ? null : data?.user
  if (!user) return null
  // O banco confirma a conta e o código de dois passos (aal2).
  const { data: isAdmin } = await client.rpc('is_admin')
  if (isAdmin !== true) return null
  return user
}

async function loadEnsaio(id: string) {
  const { data, error } = await admin.from('ensaios').select('*').eq('id', id).single()
  if (error || !data) throw new Error('Ensaio não encontrado.')
  return data
}

async function selectedCount(ensaioId: string) {
  const { count } = await admin.from('fotos').select('id', { count: 'exact', head: true })
    .eq('ensaio_id', ensaioId).eq('tipo', 'prova').eq('selecionada', true)
  return count || 0
}

async function finalCount(ensaioId: string) {
  const { count } = await admin.from('fotos').select('id', { count: 'exact', head: true })
    .eq('ensaio_id', ensaioId).eq('tipo', 'final')
  return count || 0
}

async function notifySelection(ensaio: any, codigo: string) {
  if (!codigo || codigo !== ensaio.codigo_acesso) return json({ error: 'Acesso inválido.' }, 401)
  if (!['selecao_finalizada', 'em_edicao', 'fotos_disponiveis', 'selecionado', 'entregue'].includes(ensaio.status)) {
    return json({ error: 'A seleção ainda não foi finalizada.' }, 409)
  }

  const count = await selectedCount(ensaio.id)
  const { count: loggedSelection } = await admin.from('admin_activity').select('id', { count: 'exact', head: true })
    .eq('activity_type', 'client_selection_completed').eq('entity_id', String(ensaio.id))
  if (!loggedSelection) {
    await admin.from('admin_activity').insert({
      activity_type: 'client_selection_completed',
      title: `Seleção finalizada — ${ensaio.titulo || 'Ensaio'}`,
      detail: `${count} fotografia(s) selecionada(s) pela cliente.`,
      entity_type: 'ensaio', entity_id: String(ensaio.id), severity: 'success',
    })
  }
  const results: Array<{ recipient: string; sent: boolean; reason?: string }> = []
  const nome = firstName(ensaio.cliente_nome)
  const areaCliente = `${SITE_URL}/area-cliente`
  const adminUrl = `${SITE_URL}/admin`

  if (!ensaio.email_selecao_cliente_enviado_em) {
    if (!ensaio.cliente_email) {
      results.push({ recipient: 'cliente', sent: false, reason: 'E-mail da cliente não informado.' })
    } else {
      try {
        const html = emailShell(`
          <p style="margin-top:0;color:#f0ede6;font-family:Georgia,serif;font-size:27px;line-height:1.25;">Olá, ${escapeHtml(nome)}.</p>
          <p>A sua seleção foi recebida com sucesso.</p>
          <p>A partir de agora, as fotografias escolhidas seguem para a etapa de edição, onde cada imagem será trabalhada com o cuidado necessário para chegar ao resultado final.</p>
          <p>Assim que tudo estiver pronto e disponível na sua área privada, você receberá um novo e-mail.</p>
          <p>Obrigado pela confiança.</p>${button('Acessar área do cliente', areaCliente)}`)
        await sendEmail({
          to: ensaio.cliente_email,
          subject: 'Seleção recebida — Rangel Santos Fotografia',
          html,
          text: `Olá, ${nome}. A sua seleção foi recebida com sucesso. As fotografias escolhidas seguem agora para a etapa de edição. Assim que tudo estiver pronto, você receberá um novo e-mail.`,
        })
        const sentAt = new Date().toISOString()
        await admin.from('ensaios').update({ email_selecao_cliente_enviado_em: sentAt }).eq('id', ensaio.id)
        ensaio.email_selecao_cliente_enviado_em = sentAt
        results.push({ recipient: 'cliente', sent: true })
      } catch (error) {
        console.error('Falha ao enviar confirmação para cliente:', error)
        results.push({ recipient: 'cliente', sent: false, reason: error?.message || 'Falha no envio.' })
      }
    }
  }

  if (!ensaio.email_selecao_fotografo_enviado_em) {
    try {
      const photographerEmail = await getPhotographerEmail()
      if (!photographerEmail) {
        results.push({ recipient: 'fotografo', sent: false, reason: 'PHOTOGRAPHER_EMAIL/site_settings.email ausente.' })
      } else {
        const dataSelecao = ensaio.selecionado_em
          ? new Intl.DateTimeFormat('pt-PT', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Lisbon' }).format(new Date(ensaio.selecionado_em))
          : 'Agora'
        const html = emailShell(`
          <p style="margin-top:0;color:#f0ede6;font-family:Georgia,serif;font-size:27px;line-height:1.25;">Nova seleção finalizada</p>
          <p><strong style="color:#f0ede6;">${escapeHtml(ensaio.cliente_nome || 'Cliente')}</strong> finalizou a seleção do ensaio <strong style="color:#f0ede6;">${escapeHtml(ensaio.titulo)}</strong>.</p>
          <div style="margin:22px 0;padding:18px;border:1px solid #302e2a;background:#10100f;">
            <div><strong style="color:#f0ede6;">Fotografias selecionadas:</strong> ${count}</div>
            <div style="margin-top:8px;"><strong style="color:#f0ede6;">Data:</strong> ${escapeHtml(dataSelecao)}</div>
          </div>${button('Abrir Admin', adminUrl)}`)
        await sendEmail({
          to: photographerEmail,
          subject: `Nova seleção finalizada — ${ensaio.cliente_nome || ensaio.titulo}`,
          html,
          text: `${ensaio.cliente_nome || 'Cliente'} finalizou a seleção do ensaio ${ensaio.titulo}. Fotografias selecionadas: ${count}.`,
        })
        const sentAt = new Date().toISOString()
        await admin.from('ensaios').update({ email_selecao_fotografo_enviado_em: sentAt }).eq('id', ensaio.id)
        ensaio.email_selecao_fotografo_enviado_em = sentAt
        results.push({ recipient: 'fotografo', sent: true })
      }
    } catch (error) {
      console.error('Falha ao enviar aviso para fotógrafo:', error)
      results.push({ recipient: 'fotografo', sent: false, reason: error?.message || 'Falha no envio.' })
    }
  }

  const refreshed = await loadEnsaio(ensaio.id)
  const sent = results.filter(r => r.sent).length
  const pending = results.filter(r => r.sent === false).length
  return json({
    ok: true,
    email_sent: pending === 0,
    message: pending
      ? 'Seleção registrada; algumas notificações ainda precisam de configuração ou nova tentativa.'
      : (sent ? 'E-mails da seleção enviados com sucesso.' : 'Os e-mails da seleção já haviam sido enviados.'),
    results,
    ensaio: refreshed,
  })
}

async function sendDeliveryEmail(ensaio: any) {
  const nome = firstName(ensaio.cliente_nome)
  const areaCliente = `${SITE_URL}/area-cliente`
  const html = emailShell(`
    <p style="margin-top:0;color:#f0ede6;font-family:Georgia,serif;font-size:29px;line-height:1.25;">Suas fotografias estão prontas.</p>
    <p>Olá, ${escapeHtml(nome)}.</p>
    <p>O resultado final do seu ensaio já está disponível na sua área privada.</p>
    <p>Reserve um momento para vê-las com calma. Espero que você goste do resultado tanto quanto eu gostei de preparar cada imagem.</p>
    ${SITE_URL ? button('Ver minhas fotografias', areaCliente) : ''}
    <p style="margin-top:28px;">Obrigado por confiar em meu trabalho e me permitir fazer parte desse momento.</p>`)
  await sendEmail({
    to: ensaio.cliente_email,
    subject: 'Suas fotografias estão prontas ✦',
    html,
    text: `Olá, ${nome}. Suas fotografias estão prontas. O resultado final do seu ensaio já está disponível na sua área privada: ${areaCliente}`,
  })
}

async function publishFinal(req: Request, ensaio: any) {
  const user = await requireAdmin(req)
  if (!user) return json({ error: 'Acesso administrativo necessário.' }, 401)

  const qty = await finalCount(ensaio.id)
  if (qty < 1) return json({ error: 'Adicione pelo menos uma fotografia final antes de publicar.' }, 409)
  const publishableStatuses = ['preparando', 'aguardando_selecao', 'selecao_finalizada', 'selecionado', 'em_edicao', 'fotos_disponiveis', 'entregue']
  if (!publishableStatuses.includes(ensaio.status || 'preparando')) {
    return json({ error: 'Este ensaio não está disponível para publicação.' }, 409)
  }

  // Guardamos o estado anterior para que uma falha no e-mail não avance nem
  // altere o fluxo escolhido (com seleção ou entrega direta).
  const previousStatus = ensaio.status || 'preparando'

  if (ensaio.email_entrega_cliente_enviado_em && ensaio.expires_at) {
    return json({
      ok: true,
      email_sent: true,
      message: 'As fotos já estavam publicadas e o e-mail de entrega já havia sido enviado.',
      ensaio,
    })
  }

  if (!ensaio.cliente_email) {
    const { error: resetError } = await admin.from('ensaios').update({
      status: previousStatus,
      delivered_at: null,
      expires_at: null,
      email_entrega_cliente_enviado_em: null,
      expired_at: null,
      deletion_scheduled_at: null,
    }).eq('id', ensaio.id)
    if (resetError) throw new Error(resetError.message)
    const refreshed = await loadEnsaio(ensaio.id)
    return json({
      ok: true,
      email_sent: false,
      delivery_confirmed: false,
      message: 'Entrega não concluída: o ensaio não possui e-mail da cliente. Adicione o e-mail e tente novamente.',
      ensaio: refreshed,
    })
  }

  try {
    await sendDeliveryEmail(ensaio)

    const sentAt = new Date()
    const expiryDays = Math.max(Number(ensaio.expiry_days) || 30, 1)
    const expiresAt = new Date(sentAt.getTime() + expiryDays * 86400000)
    const { error } = await admin.from('ensaios').update({
      status: 'fotos_disponiveis',
      publicado_em: ensaio.publicado_em || sentAt.toISOString(),
      delivered_at: sentAt.toISOString(),
      expires_at: expiresAt.toISOString(),
      email_entrega_cliente_enviado_em: sentAt.toISOString(),
      expired_at: null,
      deletion_scheduled_at: null,
    }).eq('id', ensaio.id)
    if (error) throw new Error(`O e-mail foi enviado, mas não foi possível confirmar a entrega: ${error.message}`)
    const refreshed = await loadEnsaio(ensaio.id)
    return json({
      ok: true,
      email_sent: true,
      delivery_confirmed: true,
      message: `Fotos publicadas, cliente notificada e prazo de ${expiryDays} dias iniciado.`,
      ensaio: refreshed,
    })
  } catch (error) {
    console.error('Entrega não confirmada:', error)
    const { error: resetError } = await admin.from('ensaios').update({
      status: previousStatus,
      delivered_at: null,
      expires_at: null,
      email_entrega_cliente_enviado_em: null,
      expired_at: null,
      deletion_scheduled_at: null,
    }).eq('id', ensaio.id)
    if (resetError) console.error('Falha ao restaurar estado não entregue:', resetError)
    const refreshed = await loadEnsaio(ensaio.id)
    return json({
      ok: true,
      email_sent: false,
      delivery_confirmed: false,
      message: `Entrega não confirmada. O prazo não começou: ${error?.message || 'falha no envio do e-mail.'}`,
      ensaio: refreshed,
    })
  }
}

async function sendManualSelectionReminder(req: Request, ensaio: any) {
  const user = await requireAdmin(req)
  if (!user) return json({ error: 'Acesso administrativo necessário.' }, 401)
  if (ensaio.status !== 'aguardando_selecao') return json({ error: 'Este ensaio não está aguardando a seleção da cliente.' }, 409)
  if (!ensaio.cliente_email) return json({ error: 'Adicione o e-mail da cliente antes de enviar o lembrete.' }, 409)

  const { count: accessCount } = await admin.from('admin_activity').select('id', { head: true, count: 'exact' })
    .eq('activity_type', 'client_gallery_accessed').eq('entity_id', String(ensaio.id))
  const nome = firstName(ensaio.cliente_nome)
  const areaCliente = `${SITE_URL}/area-cliente`
  const message = accessCount
    ? 'Vimos que você já deu uma olhada nas fotografias. Quando quiser finalizar a escolha, é só voltar à sua área privada.'
    : 'Suas fotografias estão esperando por você na área privada.'
  const html = emailShell(`
    <p style="margin-top:0;color:#f0ede6;font-family:Georgia,serif;font-size:27px;line-height:1.25;">Olá, ${escapeHtml(nome)}.</p>
    <p>${escapeHtml(message)}</p>
    <p>Ensaio: <strong style="color:#f0ede6;">${escapeHtml(ensaio.titulo || 'Ensaio')}</strong>.</p>
    ${button('Continuar seleção', areaCliente)}
    <p>Se tiver alguma dúvida sobre a escolha, pode entrar em contato conosco.</p>`)
  await sendEmail({
    to: ensaio.cliente_email,
    subject: 'Um lembrete sobre a seleção das suas fotografias',
    html,
    text: `Olá, ${nome}. ${message} Acesse ${areaCliente}`,
  })
  await admin.from('admin_activity').insert({
    activity_type: 'selection_reminder_manual',
    title: `Lembrete manual enviado — ${ensaio.titulo || 'Ensaio'}`,
    detail: `Lembrete enviado à cliente${accessCount ? ' com tom suave, pois ela já acessou a galeria' : ''}.`,
    entity_type: 'ensaio', entity_id: String(ensaio.id), severity: 'info',
  })
  return json({ ok: true, email_sent: true, message: 'Lembrete enviado para a cliente.' })
}

// Repete só o e-mail de entrega: não mexe no estado, na data nem no prazo.
async function resendDelivery(req: Request, ensaio: any) {
  if (!await requireAdmin(req)) return json({ error: 'Acesso administrativo necessário.' }, 401)
  if (!['fotos_disponiveis', 'entregue'].includes(ensaio.status)) return json({ error: 'As fotos finais ainda não foram publicadas.' }, 409)
  if (ensaio.expires_at && new Date(ensaio.expires_at) <= new Date()) return json({ error: 'O prazo da galeria terminou. Estenda o prazo antes de reenviar.' }, 409)
  if (!ensaio.cliente_email) return json({ error: 'Adicione o e-mail da cliente antes de reenviar.' }, 409)
  await sendDeliveryEmail(ensaio)
  return json({ ok: true, email_sent: true, message: 'E-mail de entrega reenviado para a cliente. O prazo não mudou.' })
}

async function notifySelectionReady(req: Request, ensaio: any) {
  if (!await requireAdmin(req)) return json({ error: 'Acesso administrativo necessário.' }, 401)
  if (ensaio.status !== 'aguardando_selecao') return json({ error: 'Este ensaio não está aguardando a seleção da cliente.' }, 409)
  if (!ensaio.cliente_email) return json({ error: 'O ensaio não tem o e-mail da cliente.' }, 409)

  const nome = firstName(ensaio.cliente_nome)
  const areaCliente = `${SITE_URL}/area-cliente`
  const html = emailShell(`
    <p style="margin-top:0;color:#f0ede6;font-family:Georgia,serif;font-size:27px;line-height:1.25;">Olá, ${escapeHtml(nome)}.</p>
    <p>As fotografias do seu ensaio <strong style="color:#f0ede6;">${escapeHtml(ensaio.titulo || 'Ensaio')}</strong> já estão disponíveis para você escolher as suas favoritas.</p>
    <p>O seu login é <strong style="color:#f0ede6;">${escapeHtml(ensaio.slug)}</strong>. Se não tiver a senha, pode criar uma nova em “Esqueci meus dados de acesso”, na mesma página.</p>
    ${button('Escolher fotografias', areaCliente)}
    <p>Se tiver alguma dúvida sobre a escolha, pode entrar em contato conosco.</p>`)
  await sendEmail({
    to: ensaio.cliente_email,
    subject: 'As suas fotografias estão prontas para a seleção',
    html,
    text: `Olá, ${nome}. As fotografias do seu ensaio já estão disponíveis para você escolher as suas favoritas. O seu login é ${ensaio.slug}. Acesse ${areaCliente}`,
  })
  return json({ ok: true, email_sent: true, message: 'E-mail enviado para a cliente.' })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !SUPABASE_ANON_KEY) {
    return json({ error: 'Configuração do Supabase ausente na Edge Function.' }, 500)
  }

  try {
    const body = await req.json()
    const action = body?.action
    const ensaioId = body?.ensaio_id
    if (!action || !ensaioId) return json({ error: 'action e ensaio_id são obrigatórios.' }, 400)
    const ensaio = await loadEnsaio(ensaioId)
    if (action === 'selection_finalized') return await notifySelection(ensaio, body?.codigo)
    if (action === 'publish_final') return await publishFinal(req, ensaio)
    if (action === 'delivery_resend') return await resendDelivery(req, ensaio)
    if (action === 'selection_ready') return await notifySelectionReady(req, ensaio)
    if (action === 'selection_reminder_manual') return await sendManualSelectionReminder(req, ensaio)
    return json({ error: 'Ação desconhecida.' }, 400)
  } catch (error) {
    console.error(error)
    return json({ error: error?.message || 'Erro interno.' }, 500)
  }
})
