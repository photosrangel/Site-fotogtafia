// Contactos públicos: vêm de Admin > Configurações; vazios ou inválidos usam estes.
const WHATSAPP = '351931159748';
const INSTAGRAM = 'photosrangel';

export function whatsappContact(value?: string | null) {
  let digits = (value || '').replace(/\D/g, '').replace(/^00/, '') || WHATSAPP;
  if (/^[29]\d{8}$/.test(digits)) digits = `351${digits}`; // número português sem indicativo
  const pt = digits.match(/^(351)(\d{3})(\d{3})(\d{3})$/);
  return { url: `https://wa.me/${digits}`, label: pt ? `+${pt.slice(1).join(' ')}` : `+${digits}` };
}

// Aceita "@nome", "nome", "instagram.com/nome" ou o endereço completo.
export function instagramContact(value?: string | null) {
  const user = (value || '').trim().replace(/^(https?:\/\/)?((www|m)\.)?instagram\.com\//i, '').replace(/^@/, '').split(/[/?#]/)[0];
  const name = /^[\w.]{1,30}$/.test(user) ? user : INSTAGRAM;
  return { url: `https://instagram.com/${name}`, label: `@${name}` };
}
