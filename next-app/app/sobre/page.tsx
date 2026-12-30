import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import '../paginas.css';
import { Shell } from '@/components/home/shell';
import { getNativePageData,legacyMediaUrl } from '@/lib/site-content';
import { instagramContact,whatsappContact } from '@/lib/contacts';

export const metadata:Metadata={title:'Sobre o fotógrafo',description:'Conheça Rangel Santos, fotógrafo de retratos femininos em Vale de Cambra.',alternates:{canonical:'/sobre'},openGraph:{url:'/sobre',images:['/legacy/images/sobre-retrato.jpg']}};
export const viewport: Viewport = { colorScheme: 'only light' };
export const revalidate = 30;
const defaults={eyebrow:'Sobre mim',paragraphs:['Meu nome é Rangel Santos, fotógrafo em Vale de Cambra, Portugal. Meu trabalho é dedicado ao retrato feminino — não o retrato que só mostra como você é por fora, mas aquele que devolve algo por dentro.','Ajudar mulheres a reconstruir a autoestima é o que me motiva a cada sessão. Muitas chegam inseguras diante da câmera, e minha função é criar o ambiente certo para que isso se dissolva — com luz, tempo, e escuta.','Cada projeto é entregue com cuidado: você recebe um link privado para escolher suas fotos favoritas, e eu trato as imagens escolhidas uma a uma antes da entrega final.'],specs:[{label:'Baseado em',value:'Vale de Cambra, Portugal'},{label:'Especialidade',value:'Retrato Feminino & Autoestima'},{label:'Prazo de entrega',value:'05–10 dias úteis'},{label:'Atende',value:'Vale de Cambra e arredores'}]};

export default async function AboutPage(){
  const {settings,content}=await getNativePageData('sobre');
  const c=content.conteudo||{};
  const paragraphs=Array.isArray(c.paragraphs)&&c.paragraphs.length?c.paragraphs:defaults.paragraphs;
  const saved=Array.isArray(c.specs)?c.specs.filter((item:any)=>item?.label&&item?.value):[];
  const key=(value:string)=>String(value||'').toLocaleLowerCase('pt-PT').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const savedMap=new Map(saved.map((item:any)=>[key(item.label),item]));
  const specs=defaults.specs.map(item=>{const match=savedMap.get(key(item.label)) as {label:string;value:string}|undefined;if(match){savedMap.delete(key(item.label));return match}if(item.label==='Baseado em'&&settings.location)return {...item,value:settings.location};if(item.label==='Especialidade'&&settings.specialty)return {...item,value:settings.specialty};return item});
  savedMap.forEach((item:any)=>specs.push(item));
  const portrait=legacyMediaUrl(c.portrait_url,'images/sobre-retrato.jpg');
  /* O enquadramento padrão do Admin (50/72) era o do desenho anterior: aqui é o ponto zero, e os ajustes somam-se. */
  const shift=(value:unknown,zero:number,natural:number)=>Math.min(100,Math.max(0,natural+Number(value??zero)-zero));
  const focus={objectPosition:`${shift(c.portrait_focus_x,50,50)}% ${shift(c.portrait_focus_y,72,20)}%`} as CSSProperties;
  const [lead,...others]=paragraphs as string[];
  const [firstName,...lastNames]=(settings.site_name||'Rangel Santos').split(/\s+[—–|-]\s+/)[0].trim().split(/\s+/);
  const instagram=instagramContact(settings.instagram_url),whatsapp=whatsappContact(settings.whatsapp),email=settings.email||'rangelsantos1812@gmail.com';
  const at=(index:number)=>({'--i':index}) as CSSProperties;
  return <Shell active="/sobre" siteName={settings.site_name} invite={false}><main className="vn-sobre">
    <header className="vn-eu vn-abre vn-w">
      <div className="f"><img src={portrait} alt={c.portrait_alt||'Retrato de Rangel Santos, fotógrafo'} fetchPriority="high" style={focus}/></div>
      <div className="nome"><p className="vn-rv">{c.eyebrow||defaults.eyebrow}</p><h1 className="vn-ti" aria-label={[firstName,...lastNames].join(' ')}><span className="li"><span>{firstName} </span></span>{lastNames.length?<span className="li" style={at(1)}><span><em>{lastNames.join(' ')}</em></span></span>:null}</h1>
        <p className="lead vn-rv" style={at(2)}>{lead}</p>
        <Link href={c.cta_url||'/contato'} className="vn-bt vn-rv" style={at(3)}>{c.cta_text||'Vamos conversar'} <s aria-hidden="true">→</s></Link></div>
      <dl>{specs.map((spec:{label:string;value:string},index:number)=><div key={index} className="vn-rv" style={at(index)}><dt>{spec.label}</dt><dd>{spec.value}</dd></div>)}</dl>
      <div className="redes">
        <a className="vn-redondo vn-toque" href={instagram.url} target="_blank" rel="noopener" aria-label={`Instagram ${instagram.label}`}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.700"/><path d="M16.600 7.400h.01"/></svg></a>
        <a className="vn-redondo vn-toque" href={whatsapp.url} target="_blank" rel="noopener" aria-label={`WhatsApp ${whatsapp.label}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.500 3.500h3l1.500 4-2 1.600a12 12 0 0 0 5.900 5.900l1.600-2 4 1.500v3a2 2 0 0 1-2.200 2A17 17 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z"/></svg></a>
        <a className="vn-redondo vn-toque" href={`mailto:${email}`} target="_blank" rel="noopener" aria-label={`E-mail ${email}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v12.500H3zM3.500 6.500l8.500 6.500 8.500-6.500"/></svg></a>
      </div>
    </header>
    <section className="vn-eu-texto">
      <div className="f vn-cor"><div className="cl"><img src="/legacy/images/retrato-01.jpg" alt="Rangel Santos sentado no estúdio, ao lado de um candeeiro aceso" loading="lazy"/></div></div>
      <div className="t"><h2 className="vn-ti"><span className="li"><span>Fotografar é criar</span></span><span className="li" style={at(1)}><span>espaço para você</span></span><span className="li" style={at(2)}><span><em>se reconhecer.</em></span></span></h2>
        {others.map((text,index)=><p key={index} className="vn-rv" style={at(index)}>{text}</p>)}
        <Link href="/galeria" className="vn-bt vn-rv">Ver a galeria <s aria-hidden="true">→</s></Link></div>
    </section>
  </main></Shell>;
}
