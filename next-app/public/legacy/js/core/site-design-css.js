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
  if (type !== 100) css.push(`${P}:not(.vn) :is(.hero-title,.section-title,main h1){zoom:${type / 100}}`);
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

  css.push(...homeCss(c, { logo, blur, ms, ease, sectionFrom, type, width, space, overlay, gap, radius }));

  return css.filter(Boolean).join('\n');
}

/* Página inicial nova (.vn): os mesmos controlos, traduzidos para fundo claro e sem cápsula no menu. */
function homeCss(c, { logo, blur, ms, ease, sectionFrom, type, width, space, overlay, gap, radius }) {
  const nav = '.vn .vn-nav';
  const closed = `${nav}:not(.ab)`;
  const css = [];
  if (c.nav_style === 'transparent') css.push(`${closed}{background:transparent;color:#e6e3dc;mix-blend-mode:difference}${closed} .vn-bt{--c:#e6e3dc;--t:#0b0b0a}`);
  if (c.nav_style === 'solid') css.push(`${closed}{background:#e6e3dc}`);
  if (c.nav_position === 'static') css.push(`${nav}{position:absolute;transform:none}`);
  if (c.nav_density === 'compact') css.push(`${nav}{--nav-y:6px}@media(max-width:900px){${nav}{--nav-y:4px}}`);
  if (c.nav_density === 'airy') css.push(`${nav}{--nav-y:28px}@media(max-width:900px){${nav}{--nav-y:18px}}`);
  if (logo !== 100) css.push(`.vn .vn-logo{transform:scale(${logo / 100});transform-origin:left center}`);
  if (c.nav_cta === 'filled') css.push(`@media(min-width:901px){${nav} .vn-cta{background:#0b0b0a;color:#e6e3dc;padding:0 20px;border-radius:99px}}`);
  if (c.nav_cta === 'hidden') css.push(`${nav} .vn-cta{display:none}`);
  if (blur && c.nav_style !== 'transparent') css.push(`${closed}:not(.topo){background:rgba(230,227,220,.72)}${closed}:not(.topo)::before{content:"";position:absolute;inset:0;z-index:-1;-webkit-backdrop-filter:blur(${blur}px);backdrop-filter:blur(${blur}px)}`);
  if (sectionFrom) {
    const end = c.motion_speed === 'fast' ? 140 : c.motion_speed === 'slow' ? 420 : 260;
    css.push(`@media(prefers-reduced-motion:no-preference){@supports(animation-timeline:view()){@keyframes siteDesignSection{from{${sectionFrom}}}.vn :is(.vn-cats>div,.vn-man,.vn-obs>div,.vn-passos>ol,.vn-sob .t,.vn-fecho){animation:siteDesignSection linear backwards;animation-timeline:view();animation-range:entry 0px entry ${end}px}}}`);
  }
  if (c.motion_speed === 'fast' || c.motion_speed === 'slow') css.push(`.vn-js .vn .li>span,.vn-js .vn .vn-rv,.vn-js .vn .vn-ob .cl{transition-duration:${c.motion_speed === 'fast' ? '.6s' : '1.9s'}}`);
  const photo = '.vn .vn-foto';
  const hover = '.vn :is(a,button):hover .vn-foto';
  if (c.image_hover === 'none') css.push(`${hover} img{transform:none!important}`);
  if (c.image_hover === 'zoom') css.push(`${photo} img{transition:transform ${ms}ms ${ease}!important}${hover} img{transform:scale(1.07)!important}`);
  if (c.image_hover === 'lift') css.push(`${photo}{transition:transform ${ms}ms ease,box-shadow ${ms}ms ease!important}.vn .vn-cat{overflow:visible}${hover}{transform:translateY(-8px);box-shadow:0 18px 42px rgba(0,0,0,.35)}${hover} img{transform:none!important}`);
  if (type !== 100) css.push(`.vn{--tz:${type / 100}}`);
  if (width !== 1200) css.push(`@media(min-width:1041px){.vn{--gw:max(3.4vw,calc((100% - ${width}px)/2))}}`);
  if (space) css.push(`.vn{--esp:${space}px}@media(max-width:760px){.vn{--esp:${Math.round(space / 3)}px}}`);
  if (overlay !== 40) css.push(`.vn{--veu:${(overlay / 40).toFixed(3)}}`);
  if (gap !== 2) css.push(`.vn{--vao:${(gap - 2) * 2}px}`);
  if (radius) css.push(`${photo}{border-radius:${radius}px}`);
  return css;
}
