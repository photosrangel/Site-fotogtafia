'use client';

import Link from 'next/link';
import { useState, type CSSProperties } from 'react';
import { SitePhoto } from '@/components/site-photo';
import type { PublicCategory, PublicGallery, PublicTrail } from '@/lib/public-gallery';

const normalizeName = (value?: string) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const PORTRAIT_CATEGORIES = ['estudio', 'externo', 'corporativo', 'retratos', 'retrato'];
const SELF_ESTEEM_CATEGORIES = ['autoestima', 'sensual', 'boudoir'];

function knownTrailCategories(trail: PublicTrail) {
  const identity = normalizeName(`${trail.slug} ${trail.name}`);
  if (identity.includes('autoestima') && (identity.includes('sensual') || identity.includes('boudoir'))) return SELF_ESTEEM_CATEGORIES;
  if (identity.includes('retrato') && identity.includes('corporativo')) return PORTRAIT_CATEGORIES;
  return undefined;
}

/*
 * Quais as capas em tamanho duplo, para que as filas de quatro fiquem sempre completas,
 * seja qual for o número de ensaios. 'd' encosta à direita.
 */
function largeCovers(total: number): Record<number, 'e' | 'd'> {
  if (total === 3) return {};
  const extra = total % 4;
  if (extra === 1) return { 0: 'e' };
  if (extra === 2) return total >= 10 ? { 0: 'e', 5: 'd' } : { 0: 'e', 1: 'd' };
  if (extra === 3) return { 0: 'e', 1: 'd', 2: 'e' };
  return {};
}

/* Fotografias deitadas que abrem cada trilha, pelo fim do nome do ficheiro. A capa escolhida no Admin passa à frente. */
const BANNERS = [{ file: '-img-1593.jpg', focus: '50% 16%', phone: '34% 20%', top: false, side: true }, { file: '-0005-editar.jpg', focus: '50% 78%', phone: '22% 50%', top: true, side: false }];

export type CategoryPhoto = { slug: string; photo: string; focus: string };

/* Cada trilha é um mundo à parte: os retratos profissionais nunca aparecem misturados com o trabalho artístico e sensual. */
export function GalleryExperience({ trails, categories, galleries, categoryPhotos }: {
  trails: PublicTrail[];
  categories: PublicCategory[];
  galleries: PublicGallery[];
  categoryPhotos: CategoryPhoto[];
}) {
  const [filters, setFilters] = useState<Record<string, string>>({});
  const seen = new Set<string>();
  const worlds = [...trails, null].map((trail, index) => {
    const allowed = trail && knownTrailCategories(trail);
    const own = galleries.filter(item => !seen.has(item.id) && (!trail || (allowed ? allowed.includes(normalizeName(item.categorySlug)) : item.trailId === trail.id)));
    own.forEach(item => seen.add(item.id));
    const photos = own.flatMap(item => item.photos.map(photo => photo.image_url));
    const banner = BANNERS.find(item => photos.some(url => url.endsWith(item.file)));
    return {
      id: trail?.id || 'outros', anchor: trail?.slug || 'outros-ensaios', name: trail?.name || 'Outros ensaios', description: trail?.description,
      own, isTrail: Boolean(trail), dark: index % 2 === 1,
      categories: categories.filter(category => own.some(item => item.categorySlug === category.slug)),
      photo: trail?.cover_url || photos.find(url => banner && url.endsWith(banner.file)) || own[0]?.cover_url || photos[0],
      focus: trail?.cover_url || !banner ? `${trail?.cover_focus_x ?? 50}% ${trail?.cover_focus_y ?? 50}%` : banner.focus,
      top: Boolean(!trail?.cover_url && banner?.top),
      side: Boolean(!trail?.cover_url && banner?.side),
      phone: trail?.cover_url || !banner ? `${trail?.cover_focus_x ?? 50}% ${trail?.cover_focus_y ?? 50}%` : banner.phone
    };
  }).filter(world => world.own.length);

  function open(world: string, anchor: string, slug: string) {
    setFilters(current => ({ ...current, [world]: slug }));
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.querySelector(`#${CSS.escape(anchor)} .vn-filtros`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    }));
  }

  return <>
    <nav className="vn-portas vn-w" aria-label="Tipos de ensaio" id="tipos">
      {worlds.map(world => <div key={world.id} style={{ '--n': world.categories.length || 1 } as CSSProperties}>
        <p>{world.name}</p>
        {world.categories.map((category, index) => {
          const chosen = categoryPhotos.find(item => item.slug === category.slug);
          const first = world.own.find(item => item.categorySlug === category.slug)!;
          return <button type="button" key={category.id} className="vn-porta vn-toque vn-rv" style={{ '--i': index } as CSSProperties} onClick={() => open(world.id, world.anchor, category.slug)}>
            <span className="vn-foto"><SitePhoto src={chosen?.photo || first.cover_url || first.photos[0].image_url} alt="" sizes="(max-width:900px) 45vw, 20vw" style={{ objectPosition: chosen?.focus }}/></span><b>{category.name}</b>
          </button>;
        })}
      </div>)}
    </nav>

    {worlds.map(world => {
      const filter = filters[world.id] || 'todas';
      const visible = world.own.filter(item => filter === 'todas' || item.categorySlug === filter);
      const large = largeCovers(visible.length);
      return <section key={world.id} id={world.anchor} className={`vn-mundo${world.dark ? ' escuro' : ''}`} data-gallery-trail-id={world.isTrail ? world.id : undefined}>
        <header className={`vn-faixa${world.top ? ' alto' : ''}${world.side ? ' lado' : ''}`}>
          <SitePhoto src={world.photo} alt="" sizes="100vw" loading="lazy" data-par="5" style={{ '--foco-pc': world.focus, '--foco-tel': world.phone } as CSSProperties}/>
          <div className="vn-ti"><h2><span className="li"><span><strong>{world.name}</strong></span></span></h2>{world.description ? <small className="vn-rv">{world.description}</small> : null}</div>
        </header>
        <div className="vn-w vn-mundo-corpo">
          <div className="vn-filtros" role="group" aria-label={`Filtrar ${world.name}`}>
            <button type="button" className={`vn-bt${filter === 'todas' ? ' ch' : ''}`} aria-pressed={filter === 'todas'} onClick={() => setFilters(current => ({ ...current, [world.id]: 'todas' }))}>Todos</button>
            {world.categories.length > 1 ? world.categories.map(category => <button type="button" className={`vn-bt${filter === category.slug ? ' ch' : ''}`} key={category.id} aria-pressed={filter === category.slug} onClick={() => setFilters(current => ({ ...current, [world.id]: category.slug }))}>{category.name}</button>) : null}
          </div>
          <div key={filter} className={`vn-capas${visible.length % 2 ? ' impar' : ''}${visible.length === 3 ? ' tres' : ''}`}>
            {visible.map((item, index) => <Link key={item.id} href={`/galeria/${item.slug}`} className={`vn-ob${large[index] ? ` dupla ${large[index]}` : ''}`} data-category={item.categorySlug} style={{ '--i': index % 5 } as CSSProperties} aria-label={`Abrir ensaio ${item.title}`}>
              <span className="vn-cor vn-toque vn-foto"><span className="cl"><SitePhoto sizes={large[index] ? '(max-width:900px) 100vw, 49vw' : '(max-width:900px) 50vw, 25vw'} src={item.cover_url || item.photos[0].image_url} alt={`Capa do ensaio: ${item.title}`} loading="lazy" style={{ objectPosition: `${item.cover_focus_x ?? 50}% ${item.cover_focus_y ?? 50}%` }}/></span></span>
              <span className="leg"><b>{item.title}</b><small>{item.categoryName} · {item.photos.length} {item.photos.length === 1 ? 'foto' : 'fotos'}</small></span>
            </Link>)}
            {/* Um só ensaio no filtro: mais quatro fotografias dele preenchem a linha. */}
            {visible.length === 1 ? visible[0].photos.filter(photo => photo.image_url !== visible[0].cover_url).slice(0, 4).map((photo, index) => <Link key={photo.id} href={`/galeria/${visible[0].slug}`} className="vn-ob" tabIndex={-1} aria-hidden="true" style={{ '--i': index + 1 } as CSSProperties}>
              <span className="vn-cor vn-toque vn-foto"><span className="cl"><SitePhoto sizes="(max-width:900px) 50vw, 25vw" src={photo.image_url} alt="" loading="lazy"/></span></span>
            </Link>) : null}
          </div>
        </div>
      </section>;
    })}
  </>;
}
