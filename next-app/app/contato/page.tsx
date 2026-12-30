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
  const at=(index:number)=>({'--i':index}) as CSSProperties;
  const cards=[
    {label:'WhatsApp',value:whatsapp.label,href:whatsapp.url,icon:<path d="M6.500 3.500h3l1.500 4-2 1.600a12 12 0 0 0 5.900 5.900l1.600-2 4 1.500v3a2 2 0 0 1-2.200 2A17 17 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z"/>},
    {label:'E-mail',value:email,href:`mailto:${email}`,icon:<path d="M3 6h18v12.500H3zM3.500 6.500l8.500 6.500 8.500-6.500"/>},
    {label:'Instagram',value:instagram.label,href:instagram.url,icon:<><rect x="4" y="4" width="16" height="16" rx="4.500"/><circle cx="12" cy="12" r="3.700"/><path d="M16.600 7.400h.01"/></>},
    {label:'Atendimento',value:c.atendimento||defaults.atendimento,icon:<><path d="M12 21.500s7-6.700 7-11.800a7 7 0 1 0-14 0c0 5.100 7 11.800 7 11.800z"/><circle cx="12" cy="9.700" r="2.600"/></>},
  ];
  const title=String(c.title||defaults.title);
  return <Shell active="/contato" siteName={settings.site_name} invite={false}><main className="vn-con vn-w vn-abre" style={{'--n':title.length} as CSSProperties}>
    <p className="fundo" aria-hidden="true"><span>{title}</span></p>
    <div className="corpo">
      <header><p className="vn-rv">{c.eyebrow||defaults.eyebrow}</p><h1 className="vn-ti"><span className="li"><span>Vamos criar </span></span><span className="li" style={at(1)}><span>algo <em>seu.</em></span></span></h1><p className="intro vn-rv" style={at(2)}>Conte um pouco sobre você e sobre o ensaio que imagina. Cada experiência começa com uma conversa.</p></header>
      <section className="ficha" aria-labelledby="contato-titulo"><h2 id="contato-titulo">{title}</h2><ContactForm types={types} submitLabel={c.submit_label||defaults.submit_label}/></section>
    </div>
    <ul className="cartoes">{cards.map((card,index)=>{const inner=<><i aria-hidden="true"><svg viewBox="0 0 24 24">{card.icon}</svg></i><b>{card.label}</b><span>{card.value}</span></>;return <li key={card.label} className="vn-rv" style={at(index)}>{card.href?<a className="vn-toque" href={card.href} target="_blank" rel="noopener">{inner}</a>:<div>{inner}</div>}</li>})}</ul>
  </main></Shell>;
}
