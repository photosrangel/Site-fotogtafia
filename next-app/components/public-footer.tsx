import { getNativePageData } from '@/lib/site-content';
import { instagramContact, whatsappContact } from '@/lib/contacts';
import Link from 'next/link';
export async function PublicFooter({footerText}:{footerText?:string}){
 const {settings}=await getNativePageData('contato');
 const text=footerText||settings.footer_text||'© 2026 Rangel Santos — Fotografia',location=settings.location;
 return <footer className="footer"><div className="container footer-layout"><p className="footer-invitation">Vamos criar algo que<br/>devolve confiança.</p><div className="footer-column"><span className="footer-label">Site</span><Link href="/">Início</Link><Link href="/galeria">Galeria</Link><Link href="/sobre">Sobre</Link><Link href="/contato">Contato</Link><Link href="/privacidade">Privacidade</Link><Link href="/termos">Termos</Link><a href="#definicoes-privacidade">Definições de privacidade</a></div><div className="footer-column"><span className="footer-label">Conecte-se</span><a href={instagramContact(settings.instagram_url).url} target="_blank" rel="noopener">Instagram</a><a href={whatsappContact(settings.whatsapp).url} target="_blank" rel="noopener">WhatsApp</a><Link href="/area-cliente">Área do Cliente</Link></div><div className="footer-bottom"><span className="footer-mono">{text}</span><span className="footer-mono">{location||'Vale de Cambra, Portugal'}</span></div><div className="footer-watermark" aria-hidden="true">Rangel Santos</div></div></footer>
}
