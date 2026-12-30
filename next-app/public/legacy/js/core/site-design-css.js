/*
 * CSS dos controlos de Design do Admin para as páginas públicas.
 * Usado pelo site (app/layout.tsx) e pela prévia do Admin (admin-v2.js),
 * para que a prévia mostre exatamente o que será publicado.
 *
 * Regra: um controlo no valor padrão não gera CSS nenhum. O desenho atual
 * do site é o padrão; os controlos só ajustam a partir dele.
 */
const num = (value, min, max, fallback) => {
  const n = Number(value ?? fallback);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

export function siteDesignCss(config) {
  const c = config && typeof config === 'object' ? config : {};
  const P = '.native-page';
  const css = [];

  /* Menu: a cápsula visível é o .container dentro do .nav */
  const bar = `${P} .nav .container`;
  if (c.nav_style === 'transparent') css.push(`${bar}{background:transparent!important;border-color:transparent!important;box-shadow:none!important}`);
  if (c.nav_style === 'solid') css.push(`${bar}{background:#0b0b0a!important}`);
  if (c.nav_position === 'static') css.push(`${P} .nav{position:absolute!important}${P} .nav.nav-hidden{transform:none!important;opacity:1!important}`);
  if (c.nav_density === 'compact') css.push(`${bar}{min-height:42px!important}@media(max-width:900px){${bar}{min-height:38px!important}}`);
  if (c.nav_density === 'airy') css.push(`${bar}{min-height:70px!important}@media(max-width:900px){${bar}{min-height:58px!important}}`);
  const logo = num(c.logo_scale, 85, 120, 100);
  if (logo !== 100) css.push(`${P} .nav-logo{transform:scale(${logo / 100})!important;transform-origin:left center!important}`);
  if (c.nav_cta === 'filled') css.push(`${P} .nav .nav-links .nav-cta{background:#f3f0e9!important;color:#0b0b0a!important;padding:8px 16px!important;border-radius:999px!important}`);
  if (c.nav_cta === 'hidden') css.push(`${P} .nav .nav-links .nav-cta{display:none!important}`);
  /* Numa camada própria: backdrop-filter no .container prenderia o menu do telemóvel dentro dele. */
  const blur = num(c.nav_blur, 0, 18, 0);
  if (blur) css.push(`${bar}{position:relative}${bar}::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:inherit;-webkit-backdrop-filter:blur(${blur}px);backdrop-filter:blur(${blur}px)}`);

  /* Animações. "backwards": ao terminar não sobra transform a prender elementos fixos. */
  const ms = c.motion_speed === 'fast' ? 280 : c.motion_speed === 'slow' ? 900 : 520;
  const ease = 'cubic-bezier(.22,.61,.36,1)';
  const anim = [];
  const pageFrom = { fade: 'opacity:0', 'fade-up': 'opacity:0;transform:translateY(18px)', soft: 'opacity:0;filter:blur(4px)' }[c.page_animation];
  if (pageFrom) anim.push(`@keyframes siteDesignPage{from{${pageFrom}}}${P}{animation:siteDesignPage ${c.page_animation === 'soft' ? Math.round(ms * 1.25) : ms}ms ${ease} backwards}`);
  const sectionFrom = { fade: 'opacity:0', 'fade-up': 'opacity:0;transform:translateY(24px)' }[c.section_animation];
  if (sectionFrom) {
    /* Ligada à rolagem, porque as secções começam fora do ecrã. Sem suporte no navegador, aparecem normalmente. */
    const end = c.motion_speed === 'fast' ? 140 : c.motion_speed === 'slow' ? 420 : 260;
    anim.push(`@supports(animation-timeline:view()){@keyframes siteDesignSection{from{${sectionFrom}}}${P} :is(.recent-work-section,.section .frame,.premium-about-lower,.premium-contact-shell,.gallery-story-intro,.gallery-story-details){animation:siteDesignSection linear backwards;animation-timeline:view();animation-range:entry 0px entry ${end}px}}`);
  }
  if (anim.length) css.push(`@media(prefers-reduced-motion:no-preference){${anim.join('')}}`);

  const frame = `${P} .frame`;
  if (c.image_hover === 'none') css.push(`${frame}:hover,${frame}:hover img{transform:none!important;filter:none!important}`);
  if (c.image_hover === 'zoom') css.push(`${frame} img{transition:transform ${ms}ms ease!important}${frame}:hover img{transform:scale(1.07)!important}`);
  if (c.image_hover === 'lift') css.push(`${frame}{transition:transform ${ms}ms ease,box-shadow ${ms}ms ease!important}${frame}:hover{transform:translateY(-8px)!important;box-shadow:0 18px 42px rgba(0,0,0,.35)!important;z-index:2}${frame}:hover img{transform:none!important}`);

  /* Estilo geral, sempre em relação às medidas atuais de cada página e ecrã */
  const type = num(c.type_scale, 90, 115, 100);
  if (type !== 100) css.push(`${P} :is(.hero-title,.section-title,main h1){zoom:${type / 100}}`);
  const width = num(c.content_width, 1040, 1500, 1200);
  if (width !== 1200) css.push(`@media(min-width:1041px){${P} :is(.hero,.section,.footer) .container,${P} .footer.footer>.container{padding-inline:max(40px,calc((100% - ${width}px)/2))!important}${P} :is(.premium-about-hero,.premium-about-lower,.premium-contact-hero,.premium-contact-shell,.gallery-story-hero,.gallery-story-shell){max-width:${width}px!important}}`);
  const space = num(c.section_space, 72, 160, 120) - 120;
  if (space) css.push(`${P} .section>.container{margin-block:${space}px!important}${P} .inner-page-section>.container{margin-top:${Math.max(0, space)}px!important}@media(max-width:760px){${P} .section>.container{margin-block:${Math.round(space / 3)}px!important}${P} .inner-page-section>.container{margin-top:${Math.max(0, Math.round(space / 3))}px!important}}`);
  /* 40 = intensidade atual; abaixo clareia, acima escurece */
  const overlay = num(c.hero_overlay, 0, 70, 40);
  if (overlay < 40) css.push(`${P} .hero-overlay{opacity:${(overlay / 40).toFixed(3)}!important}`);
  if (overlay > 40) css.push(`${P} .hero-overlay{background-color:rgba(11,11,10,${((overlay - 40) / 50).toFixed(3)})!important}`);

  const gap = num(c.gallery_gap, 0, 16, 2);
  if (gap !== 2) css.push(`${P} .grid.gallery-adaptive-grid{gap:${gap}px!important}`);
  const radius = num(c.image_radius, 0, 18, 0);
  if (radius) css.push(`${frame},${frame} img{border-radius:${radius}px!important}`);

  return css.join('\n');
}
