import type {Metadata,Viewport} from 'next';
import Link from 'next/link';
import {notFound} from 'next/navigation';
import '../../paginas.css';
import {Shell} from '@/components/home/shell';
import {SitePhoto} from '@/components/site-photo';
import {GalleryViewer} from '@/components/gallery-viewer';
import {getPublicGalleryData} from '@/lib/public-gallery';
import {getNativePageData} from '@/lib/site-content';
import {whatsappContact} from '@/lib/contacts';
import {photoSrcSet} from '@/lib/site-photo';
import {photoRatio,plainEdges} from '@/lib/photo-size';
import {createSupabasePublicClient} from '@/lib/supabase/public';

export const viewport:Viewport={colorScheme:'only light'};

type Props={params:Promise<{slug:string}>};

async function load(slug:string){
  const db=createSupabasePublicClient();
  const {data}=await db.from('galleries').select('id,title,slug,description,cover_url,cover_focus_x,cover_focus_y,session_type,session_location,session_date_text,credits,cta_text,cta_url,seo_title,seo_description,social_image_url,canonical_slug,published').eq('slug',slug).eq('published',true).maybeSingle();
  if(!data)return null;
  const {data:photos}=await db.from('gallery_photos').select('id,image_url,alt_text,sort_order').eq('gallery_id',data.id).eq('published',true).order('sort_order');
  return{...data,photos:photos||[]};
}

export async function generateMetadata({params}:Props):Promise<Metadata>{
  const {slug}=await params,g=await load(slug);
  if(!g)return{};
  const canonical=`/galeria/${g.canonical_slug||g.slug}`;
  const sessionType=g.session_type||'Ensaio fotográfico feminino';
  const location=g.session_location||'Vale de Cambra, Aveiro';
  // Campos SEO preenchidos no Admin continuam tendo prioridade. Quando não
  // existem, cada galeria recebe metadados descritivos próprios automaticamente.
  const title=g.seo_title||`${sessionType} — ${g.title}`;
  const description=g.seo_description||g.description||`${sessionType} de ${g.title}, fotografado por Rangel Santos em ${location}. Conheça esta sessão e o portfólio.`;
  const image=g.social_image_url||g.cover_url||g.photos[0]?.image_url;
  return{
    title,
    description,
    alternates:{canonical},
    openGraph:{title,description,url:canonical,type:'article',locale:'pt_PT',images:image?[{url:image,alt:`${sessionType} — ${g.title}`}]:[]},
    twitter:{card:'summary_large_image',title,description,images:image?[image]:[]},
  };
}

export default async function Page({params}:Props){
  const {slug}=await params,[g,{galleries},{settings}]=await Promise.all([load(slug),getPublicGalleryData(),getNativePageData('contato')]);
  if(!g)notFound();
  const details=[['Tipo de sessão',g.session_type],['Local',g.session_location],['Data',g.session_date_text],['Créditos',g.credits]].filter((item):item is [string,string]=>Boolean(item[1]));
  const hero=g.cover_url||g.photos[0]?.image_url;
  /* Sem enquadramento escolhido no Admin (50/50), o corte largo mostra a parte de cima, onde costuma estar o rosto. */
  const focus=(x?:number|null,y?:number|null)=>`${x??50}% ${(x??50)===50&&(y??50)===50?16:y}%`;
  const position=galleries.findIndex(item=>item.slug===g.slug);
  /* O ensaio seguinte é sempre da mesma área: os retratos profissionais não levam ao trabalho artístico. */
  const world=galleries.filter(item=>item.trailId===galleries[position]?.trailId);
  const next=world.length>1?world[(world.findIndex(item=>item.slug===g.slug)+1)%world.length]:undefined;
  const [heroRatio,...ratios]=await Promise.all([hero?photoRatio(hero):.8,...g.photos.map(photo=>photoRatio(photo.image_url))]);
  const photos=g.photos.map((photo,index)=>({...photo,ratio:ratios[index]}));
  const [first,...rest]=g.title.trim().split(/\s+/);
  const type=g.session_type||(position>=0?`Ensaio ${galleries[position].categoryName}`:'Ensaio fotográfico');
  const whatsapp=whatsappContact(settings.whatsapp),email=settings.email||'rangelsantos1812@gmail.com';
  const wide=heroRatio>1.15,plain=!wide&&!!hero&&await plainEdges(hero),focusX=Number(g.cover_focus_x??50),small=hero&&(photoSrcSet(hero)?.split(' ')[0]||hero);
  return <Shell active="/galeria" invite={false}>
    <main className="vn-ens">
      <header className={`vn-ens-capa vn-abre${wide?' larga':''}`} style={{'--r':heroRatio,'--n':g.title.trim().length,'--fx':(50-focusX)/100,'--fy':Number(g.cover_focus_y??50)/100} as React.CSSProperties}>
        {hero?<div className="f">{wide?null:<i className={`fundo${plain?'':' longe'}`} aria-hidden="true" style={plain?{borderImageSource:`url("${small}")`}:{backgroundImage:`url("${small}")`}}/>}<SitePhoto src={hero} alt={`Capa do ensaio: ${g.title}`} sizes={wide?'100vw':'(max-width:900px) 100vw, 56vw'} fetchPriority="high" style={{objectPosition:focus(g.cover_focus_x,g.cover_focus_y)}}/></div>:null}
        <div className="nome"><h1 className="vn-ti" aria-label={g.title}><span className="li"><span>{first}</span></span><a className="vn-redondo vn-toque" href="#fotografias" aria-label="Ver as fotografias"><span aria-hidden="true">↓</span></a>{rest.length?<span className="li" style={{'--i':1} as React.CSSProperties}><span><em>{rest.join(' ')}</em></span></span>:null}</h1></div>
      </header>
      <div className="vn-ens-intro vn-w" id="fotografias"><h2 className="vn-ti"><span className="li"><span>{type}</span></span></h2><p className="vn-rv">{g.description||`${g.photos.length} ${g.photos.length===1?'fotografia':'fotografias'}`}</p><Link className="vn-bt vn-rv" href="/galeria"><s aria-hidden="true">←</s> Galeria</Link></div>
      <section className="vn-ens-fotos" aria-label="Fotografias do ensaio"><GalleryViewer photos={photos} galleryTitle={g.title}/></section>
      {details.length>0||g.cta_text?<section className="vn-ficha vn-w">{details.length>0?<dl>{details.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>:null}{g.cta_text?<Link className="vn-bt ch" href={g.cta_url||'/contato'}>{g.cta_text}</Link>:null}</section>:null}
      <section className="vn-ens-sobre vn-w"><h2 className="vn-ti"><span className="li"><span>Por trás de cada <em>retrato</em></span></span></h2><p className="vn-rv">Meu nome é Rangel Santos, fotógrafo em Vale de Cambra, Portugal. Meu trabalho é dedicado ao retrato feminino, aquele que devolve algo por dentro.</p><i className="marca vn-rv" aria-hidden="true"/><Link className="vn-bt vn-rv" href="/sobre">Conhecer o fotógrafo <s aria-hidden="true">→</s></Link></section>
      <section className="vn-ens-contacto vn-w"><h2 className="vn-ti"><span className="li"><span>Vamos <em>conversar</em></span></span></h2><div>
        <a className="vn-toque vn-rv" href={whatsapp.url} target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.5h3l1.5 4-2 1.6a12 12 0 0 0 5.9 5.9l1.6-2 4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4.500 5.700a2 2 0 0 1 2-2.200z"/></svg><b>WhatsApp</b><span>{whatsapp.label}</span></a>
        <Link className="vn-toque vn-rv" style={{'--i':1} as React.CSSProperties} href="/contato"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.500s7-6.700 7-11.800a7 7 0 1 0-14 0c0 5.100 7 11.800 7 11.800z"/><circle cx="12" cy="9.700" r="2.600"/></svg><b>Agendar sessão</b><span>{settings.location||'Vale de Cambra, Portugal'}</span></Link>
        <a className="vn-toque vn-rv" style={{'--i':2} as React.CSSProperties} href={`mailto:${email}`} target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 5.500h19v13h-19zM3 6l9 7 9-7"/></svg><b>E-mail</b><span>{email}</span></a>
      </div></section>
      {next?<Link className="vn-prox vn-toque" href={`/galeria/${next.slug}`}><span className="t vn-ti"><small>Próximo ensaio</small><span className="nome"><span className="li"><span>{next.title.split(' ')[0]}</span></span><span className="li" style={{'--i':1} as React.CSSProperties}><span><em>{next.title.split(' ').slice(1).join(' ')}</em></span></span></span></span><span className="f vn-foto"><SitePhoto src={next.cover_url||next.photos[0].image_url} alt="" loading="lazy" sizes="(max-width:900px) 100vw, 42vw" style={{objectPosition:focus(next.cover_focus_x,next.cover_focus_y)}}/></span></Link>:null}
    </main>
  </Shell>;
}
