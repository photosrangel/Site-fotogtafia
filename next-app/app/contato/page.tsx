import type { Metadata, Viewport } from 'next';
import type { CSSProperties } from 'react';
import '../paginas.css';
import { Shell } from '@/components/home/shell';
import { ContactForm } from '@/components/contact-form';
import { getNativePageData } from '@/lib/site-content';
import { instagramContact, whatsappContact } from '@/lib/contacts';

export const metadata:Metadata={title:'Contato e agendamento',description:'Agende a sua sessão fotográfica em Vale de Cambra e arredores.',alternates:{canonical:'/contato'},openGraph:{url:'/contato'}};
export const viewport: Viewport = { colorScheme: 'only light' };
export const revalidate = 30;
const defaults={eyebrow:'Renove sua autoestima',title:'Contato',submit_label:'Enviar mensagem',tipos:['Sessão de Autoestima','Retrato em Estúdio','Retrato Externo','Sessão Sensual','Outro'],atendimento:'Vale de Cambra e arredores — sessões sob agendamento'};

export default async function ContactPage(){
  const {settings,content}=await getNativePageData('contato');const c=content.conteudo||{};const types=Array.isArray(c.tipos)&&c.tipos.length?c.tipos:defaults.tipos;const email=settings.email||'rangelsantos1812@gmail.com';const whatsapp=whatsappContact(settings.whatsapp),instagram=instagramContact(settings.instagram_url);
  return <Shell active="/contato" siteName={settings.site_name} invite={false}><main className="vn-con vn-w">
    <header className="vn-abre"><p className="vn-rv">{c.eyebrow||defaults.eyebrow}</p><h1 className="vn-ti"><span className="li"><span>Vamos criar </span></span><span className="li" style={{'--i':1} as CSSProperties}><span>algo <em>seu.</em></span></span></h1><p className="intro vn-rv">Conte um pouco sobre você e sobre o ensaio que imagina. Cada experiência começa com uma conversa.</p></header>
    <div className="corpo">
      <section className="ficha"><h2>{c.title||defaults.title}</h2><ContactForm types={types} submitLabel={c.submit_label||defaults.submit_label}/></section>
      <aside><h2 className="vn-ti"><span className="li"><span>Estou <em>por aqui.</em></span></span></h2><dl><div className="vn-rv"><dt>WhatsApp</dt><dd><a href={whatsapp.url} target="_blank" rel="noopener">{whatsapp.label}</a></dd></div><div className="vn-rv"><dt>Instagram</dt><dd><a href={instagram.url} target="_blank" rel="noopener">{instagram.label}</a></dd></div><div className="vn-rv"><dt>E-mail</dt><dd><a href={`mailto:${email}`} target="_blank" rel="noopener">{email}</a></dd></div><div className="vn-rv"><dt>Atendimento</dt><dd>{c.atendimento||defaults.atendimento}</dd></div></dl></aside>
    </div>
  </main></Shell>;
}
