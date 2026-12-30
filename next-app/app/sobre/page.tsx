import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import '../paginas.css';
import { Shell } from '@/components/home/shell';
import { getNativePageData,legacyMediaUrl } from '@/lib/site-content';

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
  const portrait=legacyMediaUrl(c.portrait_url,'images/retrato-01.jpg');
  /* O enquadramento padrão do Admin (50/72) era o do desenho anterior: aqui é o ponto zero, e os ajustes somam-se. */
  const shift=(value:unknown,zero:number,natural:number)=>Math.min(100,Math.max(0,natural+Number(value??zero)-zero));
  const focus={'--foco-pc':`${shift(c.portrait_focus_x,50,50)}% ${shift(c.portrait_focus_y,72,44)}%`,'--foco-tel':`${shift(c.portrait_focus_x,50,50)}% ${shift(c.portrait_focus_y,72,66)}%`} as CSSProperties;
  const [lead,...others]=paragraphs as string[];
  const second={'--i':1} as CSSProperties;
  return <Shell active="/sobre" siteName={settings.site_name}><main className="vn-sobre">
    <header className="vn-ens-topo vn-abre">
      <div className="f vn-foto"><img src={portrait} alt={c.portrait_alt||'Retrato de Rangel Santos, fotógrafo'} fetchPriority="high" data-par="4" style={focus}/></div>
      <div className="info vn-rv"><p>{c.eyebrow||defaults.eyebrow}</p></div>
      <h1 className="vn-ti"><span className="li"><span>Por trás </span></span><span className="li" style={second}><span>de cada </span></span><span className="li" style={{'--i':2} as CSSProperties}><span><em>retrato.</em></span></span></h1>
    </header>
    <section className="vn-ens-texto vn-w"><p className="vn-tinta">{lead.split(/\s+/).filter(Boolean).map((word,index)=><span key={index}>{word} </span>)}</p>{others.length?<div className="colunas">{others.map((text,index)=><p key={index} className="vn-rv" style={{'--i':index} as CSSProperties}>{text}</p>)}</div>:null}</section>
    <section className="vn-olhar"><div className="vn-w"><p className="vn-rv">Um olhar atento.</p><h2 className="vn-ti"><span className="li"><span>Fotografar é criar</span></span><span className="li" style={second}><span>espaço para você</span></span><span className="li" style={{'--i':2} as CSSProperties}><span><em>se reconhecer.</em></span></span></h2></div></section>
    <section className="vn-exp vn-w"><h2 className="vn-ti"><span className="li"><span>A <em>experiência</em></span></span></h2><div><dl>{specs.map((spec:{label:string;value:string},index:number)=><div key={index} className="vn-rv" style={{'--i':index} as CSSProperties}><dt>{spec.label}</dt><dd>{spec.value}</dd></div>)}</dl><Link href={c.cta_url||'/contato'} className="vn-bt ch">{c.cta_text||'Vamos conversar'} <s aria-hidden="true">→</s></Link></div></section>
  </main></Shell>;
}
