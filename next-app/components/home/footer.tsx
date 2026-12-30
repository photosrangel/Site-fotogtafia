import Link from 'next/link';
import { getNativePageData } from '@/lib/site-content';
import { currentYear } from '@/lib/current-year';
import { instagramContact, whatsappContact } from '@/lib/contacts';

/* invite: a frase final com os botões; sai nas páginas onde repetiria o que já lá está. */
export async function Footer({ invite = true }: { invite?: boolean }) {
  const { settings } = await getNativePageData('contato');
  const whatsapp = whatsappContact(settings.whatsapp).url;
  /* No telemóvel, a parte depois do travessão fica de fora para a linha caber. */
  const [owner, activity] = currentYear(settings.footer_text || '© 2027 Rangel Santos — Fotografia').split(/(?=\s+—\s)/);
  return <footer className="vn-rodape">
    {invite ? <div className="vn-fecho vn-w">
      <h2 className="vn-ti vn-h2"><span className="li"><span>Vamos criar algo</span></span><span className="li" style={{ '--i': 1 } as React.CSSProperties}><span>que devolve <em>confiança.</em></span></span></h2>
      <div className="vn-acs"><Link className="vn-bt ch" href="/contato">Agendar sessão <s aria-hidden="true">→</s></Link><a className="vn-bt" href={whatsapp} target="_blank" rel="noopener">WhatsApp</a></div>
    </div> : null}
    <div className="vn-rod vn-w">
      <div><Link href="/">Início</Link><Link href="/galeria">Galeria</Link><Link href="/sobre">Sobre</Link><Link href="/contato">Contato</Link><a href={instagramContact(settings.instagram_url).url} target="_blank" rel="noopener">Instagram</a><a href={whatsapp} target="_blank" rel="noopener">WhatsApp</a></div>
      <div><Link href="/area-cliente">Área do Cliente</Link><Link href="/privacidade">Privacidade</Link><Link href="/termos">Termos</Link><a href="#definicoes-privacidade" aria-label="Definições de privacidade">Definições<span> de privacidade</span></a></div>
      <p><span id="footer-text-preview">{owner}{activity ? <i>{activity}</i> : null}</span><br/><span>{settings.location || 'Vale de Cambra, Portugal'}</span></p>
    </div>
    <div className="vn-marca" aria-hidden="true"><span>Rangel</span> <span>Santos</span></div>
  </footer>;
}
