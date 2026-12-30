import type { Viewport } from 'next';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import './inicio.css';
import { Effects } from '@/components/home/effects';
import { Footer } from '@/components/home/footer';
import { Nav } from '@/components/home/nav';
import { Slides, type Slide } from '@/components/home/slides';
import { TitleLayers } from '@/components/home/title-layers';
import { SitePhoto } from '@/components/site-photo';
import { homeCategories, homeFeatured } from '@/lib/home-photos';
import { titleLines, titleSizes } from '@/lib/home-title';
import { currentYear } from '@/lib/current-year';
import { homeVisualCss } from '@/lib/home-visual';
import { getPublicGalleryData, getRecentPhotos } from '@/lib/public-gallery';
import { getPublishedVisualOverrides } from '@/lib/published-design';
import { photoSrcSet } from '@/lib/site-photo';
import { getNativePageData, legacyMediaUrl } from '@/lib/site-content';

/*
 * Rede de segurança: mesmo que a revalidação pedida pelo Admin falhe,
 * a página nunca fica desatualizada por mais de 30 segundos.
 */
export const revalidate = 30;
/* Impede que o modo escuro automático do navegador inverta as cores desta página. */
export const viewport: Viewport = { colorScheme: 'only light' };

/* Só esconde o que vai ser animado se o JavaScript arrancar; ao fim de 5 s sem ele, mostra tudo. */
const START = "(function(d){d.classList.add('vn-js');setTimeout(function(){if(!d.dataset.vnOk)d.classList.remove('vn-js')},5000)})(document.documentElement)";
const order = (i: number) => ({ '--i': i }) as CSSProperties;
const Arrow = () => <s aria-hidden="true">→</s>;

/* O texto vem sempre de content.hero.*; inline_styles só guarda estilo (tamanho, posição, negrito). */
export default async function HomePage() {
  const [{ settings, content }, about, { categories, galleries }, overrides] = await Promise.all([
    getNativePageData('inicio'), getNativePageData('sobre'), getPublicGalleryData(), getPublishedVisualOverrides()
  ]);
  const hero = content.hero || {};
  const recent = content.recent_work || {};
  const photos = await getRecentPhotos(Math.max(1, Number(recent.gallery_limit) || 6));
  const types = homeCategories(categories, galleries);
  const featured = homeFeatured(galleries, photos.map(photo => photo.slug));
  const categoryOf = new Map(galleries.map(gallery => [gallery.id, gallery.categoryName]));

  const title = String(hero.title || 'Retratos que revelam você').trim();
  const lines = titleLines(title);
  const slides = (Array.isArray(hero.slides) ? hero.slides : []).filter((slide: any) => slide.url && slide.published !== false).sort((a: any, b: any) => (a.sort_order || 0) - (b.sort_order || 0)).map((slide: any): Slide => ({ url: legacyMediaUrl(slide.url, 'images/hero-bg.jpg'), focus_x: slide.focus_x, focus_y: slide.focus_y }));
  const slideshow = hero.mode === 'slideshow' && slides.length > 0;
  const meta = (Array.isArray(hero.meta) ? hero.meta : []).map((item: any) => typeof item === 'string' ? { label: '', value: item } : { label: item.label || '', value: item.value || item.text || '' }).filter((item: any) => item.value).map((item: any) => ({ ...item, value: currentYear(item.value) }));

  /*
   * A figura da capa precisa de fundo transparente. Se a imagem principal do Admin for PNG ou WebP
   * (recortada), é ela que aparece; se for uma fotografia normal, entra na secção "Por trás de cada retrato".
   */
  const isCutout = (url: unknown) => /\.(png|webp)(\?|$)/i.test(String(url || ''));
  const ownFigure = isCutout(hero.desktop_image);
  const aboutText = about.content.conteudo || {};
  const portrait = legacyMediaUrl(ownFigure ? aboutText.portrait_url : hero.desktop_image, 'images/hero-bg.jpg');
  const portraitTel = ownFigure ? portrait : legacyMediaUrl(hero.mobile_image, 'images/hero-bg-mobile.jpg');
  /* O enquadramento guardado no Admin (60/81 e 63/63) era o do desenho anterior: é o ponto zero deste, e os ajustes somam-se. */
  const shift = (value: unknown, zero: number, natural: number) => Math.min(100, Math.max(0, natural + (Number(value ?? zero) - zero)));
  const focus = { '--foco-pc': `${shift(hero.static_focus_x, 60, 92)}% ${shift(hero.static_focus_y, 81, 30)}%`, '--foco-tel': `${shift(hero.static_mobile_focus_x ?? hero.static_focus_x, 63, 90)}% ${shift(hero.static_mobile_focus_y ?? hero.static_focus_y, 63, 8)}%` } as CSSProperties;

  const recentButton = String(recent.button?.text || 'Galeria completa →');
  const [featuredFirst, ...featuredRest] = (featured?.title || '').split(/\s+/);

  const mural = photos.length === 6;
  const work = (photo: (typeof photos)[number] | undefined, index: number) => photo ? <Link key={photo.id} className="vn-ob" href={`/galeria/${photo.slug}`}><span className="vn-cor vn-toque vn-foto"><span className="cl"><SitePhoto src={photo.image_url} alt={photo.alt_text} loading="lazy" sizes={`(max-width:900px) 46vw, (max-width:1099px) 31vw, ${!mural ? 31 : index === 5 ? 38 : index === 0 ? 27 : 19}vw`} style={{ objectPosition: `${photo.focus_x}% ${photo.focus_y}%` }}/></span></span><span className="leg"><b>{photo.title}</b><small>{categoryOf.get(photo.gallery_id)}</small></span></Link> : null;

  return <div className="native-page vn">
    <script dangerouslySetInnerHTML={{ __html: START }}/>
    <style dangerouslySetInnerHTML={{ __html: homeVisualCss(overrides) }}/>
    <meta name="darkreader-lock"/>
    <Effects/>
    <Nav active="/" siteName={settings.site_name}/>
    <main>
      <section className="vn-capa" style={titleSizes(lines) as CSSProperties}>
        <div className="hero-media vn-media"><Slides slides={slideshow ? slides : []} interval={Number(hero.slide_interval || 5)} transition={Number(hero.slide_transition || 1.2)}/></div>
        <div className="vn-h1"><h1 id="hero-title" data-published-text={title}>{lines.map((words, index) => <span key={index}>{index > 0 ? <br/> : null}{index === lines.length - 1 ? <>{words.slice(0, -1).join(' ')} <em>{words[words.length - 1]}</em></> : words.join(' ') + ' '}</span>)}</h1></div>
        <TitleLayers title={title}/>
        <div className="vn-fig"><img src={ownFigure ? hero.desktop_image : '/images/capa/emile-santos.webp'} width={1638} height={2048} alt={ownFigure ? hero.image_alt || '' : 'Emile Santos, de fato preto, sentada ao contrário numa cadeira, em estúdio'} fetchPriority="high"/></div>
        <div className="vn-txt">
          <div className="vn-sobrancelha"><p id="hero-eyebrow">{hero.eyebrow || ''}</p></div>
          <div className="vn-acs"><Link id="hero-secondary-button" className="vn-bt ch" href={hero.secondary_button?.url || '/contato'}>{hero.secondary_button?.text || 'Agendar sessão'}</Link><Link id="hero-primary-button" className="vn-bt" href={hero.primary_button?.url || '/galeria'}>{hero.primary_button?.text || 'Ver galeria'}</Link></div>
        </div>
        <dl className="vn-dir">{meta.map((item: any, index: number) => <div key={index}><dt>{item.label}</dt><dd id={`hero-meta-value-${index}`}>{item.value}</dd></div>)}</dl>
      </section>

      {types.length ? <section className="vn-cats" aria-label="Tipos de ensaio"><div className="vn-w">{types.map((type, index) => <Link key={type.slug} className="vn-cat vn-toque vn-rv" style={order(index)} href={type.href} aria-label={`${type.name}: ver o ensaio de ${type.gallery}`}><span className="q vn-foto"><SitePhoto src={type.photo} alt="" sizes="(max-width:900px) 62vw, 20vw" style={{ objectPosition: type.focus }}/></span><b>{type.name}</b></Link>)}</div></section> : null}

      <section className="vn-man vn-w"><p id="hero-description" className="vn-tinta">{String(hero.description || '').split(/\s+/).filter(Boolean).map((word, index) => <span key={index}>{word} </span>)}</p></section>

      <section className="vn-obs">
        <div className="vn-w">
          <div className={`vn-mural${mural ? ' vn-seis' : ''}`} style={{ '--cols': photos.length % 4 === 0 ? 4 : 3 } as CSSProperties}>
            <div className="vn-col">
              <div className="vn-tit vn-ti"><div><p id="recent-work-eyebrow">{recent.eyebrow || ''}</p><h2 className="vn-h2"><span className="li"><span id="recent-work-title">{recent.title || ''}</span></span></h2></div><Link id="recent-work-button" className="vn-bt" href={recent.button?.url || '/galeria'}>{recentButton.replace(/\s*→\s*$/, '')} {/→\s*$/.test(recentButton) ? <Arrow/> : null}</Link></div>
              {work(photos[0], 0)}
            </div>
            {photos.slice(1).map((photo, index) => work(photo, index + 1))}
          </div>
        </div>
      </section>

      {featured ? <section className="vn-dest"><SitePhoto src={featured.photo} alt={featured.alt} sizes="100vw" loading="lazy" data-par="6" style={{ objectPosition: featured.focus }}/><div className="vn-ti"><h2 className="vn-h2"><span className="li"><span>{featuredFirst}</span></span>{featuredRest.length ? <span className="li" style={order(1)}><span><em>{featuredRest.join(' ')}</em></span></span> : null}</h2><p>{featured.text}</p><Link className="vn-bt" href={`/galeria/${featured.slug}`}>Ver ensaio <Arrow/></Link></div></section> : null}

      <section className="vn-passos vn-w">
        <h2 className="vn-ti vn-h2"><span className="li"><span>Do primeiro clique</span></span><span className="li" style={order(1)}><span>à <em>entrega</em></span></span></h2>
        <ol>
          <li className="vn-rv"><h3>A sessão</h3><p>Luz, tempo e escuta, para que a insegurança diante da câmera se dissolva.</p></li>
          <li className="vn-rv" style={order(1)}><h3>A sua escolha</h3><p>Você recebe um link privado e escolhe as suas fotos favoritas.</p></li>
          <li className="vn-rv" style={order(2)}><h3>A entrega</h3><p>Cada imagem escolhida é tratada uma a uma e entregue em 5 a 10 dias úteis.</p></li>
        </ol>
        <Link className="vn-bt" href="/area-cliente">Área do Cliente <Arrow/></Link>
      </section>

      <section className="vn-sob">
        <div className="f"><picture data-par="5"><source id="hero-mobile-image" media="(max-width: 600px), (max-width: 899px) and (orientation: portrait)" srcSet={photoSrcSet(portraitTel) || portraitTel} sizes="100vw"/><img id="hero-desktop-image" className="hero-photo" src={portrait} alt={ownFigure ? aboutText.portrait_alt || 'Rangel Santos, fotógrafo' : hero.image_alt || 'Rangel Santos, fotógrafo'} loading="lazy" style={focus}/></picture></div>
        <div className="t"><h2 className="vn-ti vn-h2"><span className="li"><span>Por trás de</span></span><span className="li" style={order(1)}><span>cada <em>retrato</em></span></span></h2><p className="vn-rv">Meu nome é Rangel Santos, fotógrafo em Vale de Cambra, Portugal. Meu trabalho é dedicado ao retrato feminino, aquele que devolve algo por dentro.</p><Link className="vn-bt vn-rv" href="/sobre">Conhecer o fotógrafo <Arrow/></Link></div>
      </section>
    </main>
    <Footer/>
  </div>;
}
