'use client';

import Link from 'next/link';
import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { SitePhoto } from '@/components/site-photo';
import type { PublicCategory, PublicGallery, PublicTrail } from '@/lib/public-gallery';

const normalizeName = (value?: string) => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const PORTRAIT_CATEGORIES = ['estudio', 'externo', 'corporativo', 'retratos', 'retrato'];
const SELF_ESTEEM_CATEGORIES = ['autoestima', 'sensual', 'boudoir'];

function knownTrailCategories(trail?: PublicTrail) {
  if (!trail) return undefined;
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

export function GalleryExperience({ trails, categories, galleries, children }: {
  trails: PublicTrail[];
  categories: PublicCategory[];
  galleries: PublicGallery[];
  children: ReactNode;
}) {
  const [trail, setTrail] = useState<string | null>(null);
  const [filter, setFilter] = useState('todas');
  const filtersRef = useRef<HTMLDivElement>(null);

  const selectedTrail = trails.find(item => item.id === trail);
  const semanticCategories = knownTrailCategories(selectedTrail);
  const belongsToSelectedTrail = (categorySlug: string, trailId?: string) => {
    if (!trail) return true;
    if (semanticCategories) return semanticCategories.includes(normalizeName(categorySlug));
    return trailId === trail;
  };

  const galleriesInTrail = galleries.filter(item => belongsToSelectedTrail(item.categorySlug, item.trailId));
  const trailCategories = categories.filter(category => belongsToSelectedTrail(category.slug, category.trail_id));
  const visible = galleriesInTrail.filter(item => filter === 'todas' || item.categorySlug === filter);
  const large = largeCovers(visible.length);

  function chooseTrail(id: string | null) {
    setTrail(id);
    setFilter('todas');
    if (id) {
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
        filtersRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }));
    }
  }

  return <>
    <div className="vn-gal-topo">
      {children}
      {trails.length > 0 && <div className="vn-trilhas">
        {trails.map((item, index) => {
          const allowed = knownTrailCategories(item);
          const first = galleries.find(g => allowed ? allowed.includes(normalizeName(g.categorySlug)) : g.trailId === item.id);
          const cover = item.cover_url || first?.cover_url || first?.photos[0]?.image_url;
          return <button key={item.id} type="button" data-gallery-trail-id={item.id} className="vn-trilha vn-rv vn-toque" style={{ '--i': index + 1 } as CSSProperties} aria-pressed={trail === item.id} onClick={() => chooseTrail(trail === item.id ? null : item.id)}>
            {cover ? <span className="vn-foto"><SitePhoto src={cover} alt="" sizes="(max-width:900px) 100px, 9vw" style={{ objectPosition: `${item.cover_focus_x ?? 50}% ${item.cover_focus_y ?? 50}%` }}/></span> : null}
            <span><strong>{item.name}</strong><small>{item.description || 'Ver ensaios'}</small></span>
          </button>;
        })}
      </div>}
    </div>
    <div ref={filtersRef} className="vn-filtros" role="group" aria-label="Filtrar ensaios">
      <button type="button" aria-pressed={trail === null && filter === 'todas'} onClick={() => chooseTrail(null)}>Todas as galerias</button>
      {trail ? <button type="button" aria-pressed={filter === 'todas'} onClick={() => setFilter('todas')}>{selectedTrail?.name}</button> : null}
      {trailCategories.map(category => <button type="button" key={category.id} aria-pressed={filter === category.slug} onClick={() => setFilter(category.slug)}>{category.name}</button>)}
    </div>
    <div key={`${trail}-${filter}`} className={`vn-capas${visible.length % 2 ? ' impar' : ''}${visible.length === 3 ? ' tres' : ''}`}>
      {visible.length ? visible.map((item, index) => <Link key={item.id} href={`/galeria/${item.slug}`} className={`vn-ob${large[index] ? ` dupla ${large[index]}` : ''}`} data-category={item.categorySlug} style={{ '--i': index % 5 } as CSSProperties} aria-label={`Abrir ensaio ${item.title}`}>
        <span className="vn-cor vn-toque vn-foto"><span className="cl"><SitePhoto sizes={large[index] ? '(max-width:900px) 100vw, 49vw' : '(max-width:900px) 50vw, 25vw'} src={item.cover_url || item.photos[0].image_url} alt={`Capa do ensaio: ${item.title}`} loading={index < 3 ? 'eager' : 'lazy'} style={{ objectPosition: `${item.cover_focus_x ?? 50}% ${item.cover_focus_y ?? 50}%` }}/></span></span>
        <span className="leg"><b>{item.title}</b><small>{item.categoryName} · {item.photos.length} {item.photos.length === 1 ? 'foto' : 'fotos'}</small></span>
      </Link>) : <p>Nenhum ensaio encontrado.</p>}
    </div>
  </>;
}
