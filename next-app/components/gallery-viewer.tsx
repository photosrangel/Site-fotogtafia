'use client';

import { SitePhoto } from '@/components/site-photo';
import { enlargedPhoto } from '@/lib/site-photo';
import { css, mosaic } from '@/lib/mosaic';
import {type CSSProperties, type SyntheticEvent, useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';

type GalleryPhoto = {
  id: string;
  image_url: string;
  display_url?: string | null;
  alt_text?: string | null;
  ratio: number;
};

const enlarged = (photo: GalleryPhoto) => ({
  src: enlargedPhoto(photo.display_url || photo.image_url),
  onError: ({ currentTarget: image }: SyntheticEvent<HTMLImageElement>) => { if (image.src !== photo.image_url) image.src = photo.image_url; }
});

type GalleryViewerProps = {
  photos: GalleryPhoto[];
  galleryTitle: string;
};

export function GalleryViewer({photos, galleryTitle}: GalleryViewerProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [ratios, setRatios] = useState(() => photos.map(photo => photo.ratio));
  /* A miniatura onde se tocou: a fotografia ampliada cresce a partir dela e volta para ela. */
  const origin = useRef<HTMLElement | null>(null);
  const figure = useRef<HTMLElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const isOpen = activeIndex !== null;
  const activeRef = useRef<number | null>(null);
  useLayoutEffect(() => { activeRef.current = activeIndex; });

  const fly = useCallback((opening: boolean) => {
    const image = figure.current?.querySelector('img'), from = origin.current?.getBoundingClientRect();
    if (!image || !from || matchMedia('(prefers-reduced-motion:reduce)').matches) return null;
    const to = image.getBoundingClientRect();
    if (!to.width || from.bottom < 0 || from.top > innerHeight) return null;
    const small = `translate(${from.left + from.width / 2 - to.left - to.width / 2}px,${from.top + from.height / 2 - to.top - to.height / 2}px) scale(${from.width / to.width})`;
    return image.animate({ transform: opening ? [small, 'none'] : ['none', small] }, { duration: opening ? 620 : 380, easing: 'cubic-bezier(.2,.75,.15,1)', fill: opening ? 'none' : 'forwards' });
  }, []);
  /* Enquanto a fotografia ampliada chega, vê-se por trás a miniatura que já está carregada. */
  useLayoutEffect(() => {
    const image = figure.current?.querySelector('img');
    const small = activeIndex === null ? '' : document.querySelectorAll<HTMLImageElement>('.public-gallery-photo img')[activeIndex]?.currentSrc;
    if (image && small) image.style.background = `url("${small}") center/100% 100% no-repeat`;
  }, [activeIndex]);
  useLayoutEffect(() => { if (isOpen) fly(true); }, [isOpen, fly]);
  const closing = useRef(false);
  const close = useCallback(() => {
    if (closing.current) return;
    const index = activeRef.current;
    origin.current = index === null ? null : document.querySelectorAll<HTMLElement>('.public-gallery-photo')[index] || null;
    const back = fly(false);
    const done = () => { closing.current = false; setActiveIndex(null); origin.current?.focus({ preventScroll: true }); };
    if (!back) { done(); return; }
    closing.current = true;
    figure.current?.closest('.public-gallery-lightbox')?.classList.add('fecha');
    back.finished.then(done, done);
  }, [fly]);
  const previous = useCallback(() => {
    setActiveIndex(index => index === null ? null : (index - 1 + photos.length) % photos.length);
  }, [photos.length]);
  const next = useCallback(() => {
    setActiveIndex(index => index === null ? null : (index + 1) % photos.length);
  }, [photos.length]);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowLeft') previous();
      if (event.key === 'ArrowRight') next();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [close, isOpen, next, previous]);

  if (!photos.length) return null;

  const current = activeIndex === null ? null : photos[activeIndex];
  const before = activeIndex === null ? null : photos[(activeIndex - 1 + photos.length) % photos.length];
  const after = activeIndex === null ? null : photos[(activeIndex + 1) % photos.length];
  const hasNeighbors = photos.length > 1;

  /* Se a medida lida no servidor falhar, corrige quando a fotografia chega. */
  const check = (index: number, image: HTMLImageElement) => {
    const ratio = image.naturalWidth / image.naturalHeight;
    if (ratio && Math.abs(ratio / ratios[index] - 1) > .02) setRatios(all => all.map((value, i) => i === index ? ratio : value));
  };
  const wide = mosaic(ratios, false), narrow = mosaic(ratios, true);

  return <>
    <div className={`vn-mosaico${photos.length === 1 ? ' so' : ''}`} style={{ '--h': css(wide.height), '--h2': css(narrow.height) } as CSSProperties}>
      {photos.map((photo, index) => <button
        className="public-gallery-photo vn-ob"
        key={photo.id}
        type="button"
        style={{ '--i': index % 3, aspectRatio: ratios[index], '--x': css(wide.tiles[index].x), '--y': css(wide.tiles[index].y), '--w': css(wide.tiles[index].w), '--x2': css(narrow.tiles[index].x), '--y2': css(narrow.tiles[index].y), '--w2': css(narrow.tiles[index].w) } as CSSProperties}
        onClick={event => { origin.current = event.currentTarget; setActiveIndex(index); }}
        aria-label={`Ampliar fotografia ${index + 1} de ${photos.length}`}
      >
        <span className="vn-cor vn-toque vn-foto"><span className="cl"><SitePhoto sizes={`(max-width:900px) and (orientation:portrait) ${Math.round(narrow.tiles[index].w[0] * 100)}vw, ${Math.round(wide.tiles[index].w[0] * 100)}vw`} src={photo.image_url} alt={photo.alt_text || `Fotografia da galeria ${galleryTitle}`} loading="lazy" onLoad={event => check(index, event.currentTarget)} /></span></span>
      </button>)}
    </div>

    {current && <div className="public-gallery-lightbox" role="dialog" aria-modal="true" aria-label={`Fotografia ampliada de ${galleryTitle}`} onMouseDown={event => {
      if (event.target === event.currentTarget) close();
    }} onTouchStart={event => {
      /* Com dois dedos é ampliação, não mudança de foto. */
      touchStart.current = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
    }} onTouchEnd={event => {
      const start = touchStart.current, end = event.changedTouches[0];
      touchStart.current = null;
      if (!start || photos.length < 2 || (window.visualViewport?.scale ?? 1) > 1.05) return;
      const x = end.clientX - start.x;
      if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(end.clientY - start.y) * 1.5) (x < 0 ? next : previous)();
    }}>
      <div className="public-gallery-lightbox-top">
        <div>
          <span>Foto ampliada</span>
          <small>{activeIndex! + 1} / {photos.length}</small>
        </div>
        <button type="button" onClick={close} aria-label="Fechar visualizador">×</button>
      </div>

      <div className="public-gallery-carousel">
        {hasNeighbors && before ? <button className="public-gallery-neighbor public-gallery-neighbor-prev" type="button" onClick={previous} aria-label="Ver fotografia anterior">
          <img {...enlarged(before)} alt="" />
        </button> : <span />}

        <figure key={current.id} ref={figure} className="public-gallery-current">
          <img width={Math.round(3000 * ratios[activeIndex!])} height={3000} {...enlarged(current)} alt={current.alt_text || `Fotografia ampliada da galeria ${galleryTitle}`} />
        </figure>

        {hasNeighbors && after ? <button className="public-gallery-neighbor public-gallery-neighbor-next" type="button" onClick={next} aria-label="Ver próxima fotografia">
          <img {...enlarged(after)} alt="" />
        </button> : <span />}
      </div>

      {hasNeighbors && <>
        <button className="public-gallery-arrow public-gallery-arrow-prev" type="button" onClick={previous} aria-label="Fotografia anterior">‹</button>
        <button className="public-gallery-arrow public-gallery-arrow-next" type="button" onClick={next} aria-label="Próxima fotografia">›</button>
      </>}
    </div>}
  </>;
}
