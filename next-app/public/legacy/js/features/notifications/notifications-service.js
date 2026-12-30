import { supabase } from '../../core/supabase-client.js';

async function invokeFunction(name, body) {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    // O motivo real vem no corpo da resposta; error.message é só um aviso genérico em inglês.
    const body = await error.context?.json?.().catch(() => null);
    throw new Error(body?.error || error.message);
  }
  if (data?.error) throw new Error(data.error);
  return data || {};
}

export async function sendContactReply({ messageId, replyText, attachments = [] }) {
  return invokeFunction('contact-notifications', {
    action: 'reply',
    message_id: messageId,
    reply_text: replyText,
    attachments
  });
}

export async function notifySession(action, { sessionId, ...extra } = {}) {
  return invokeFunction('ensaio-notifications', {
    action,
    ensaio_id: sessionId,
    ...extra
  });
}
