'use client';

import { SitePhoto } from '@/components/site-photo';
import {useCallback, useEffect, useRef, useState} from 'react';

type GalleryPhoto = {
  id: string;
  image_url: string;
  alt_text?: string | null;
};

type GalleryViewerProps = {
  photos: GalleryPhoto[];
  galleryTitle: string;
};

export function GalleryViewer({photos, galleryTitle}: GalleryViewerProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const isOpen = activeIndex !== null;

  const close = useCallback(() => setActiveIndex(null), []);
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

  const layoutGalleryRows = useCallback(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const items = [...grid.querySelectorAll<HTMLElement>('.public-gallery-photo')];
    /* Para baixo: arredondar para cima faz a linha não caber e partir-se. */
    const width = Math.floor(grid.getBoundingClientRect().width);
    const parsedGap = Number.parseFloat(getComputedStyle(grid).gap);
    const gap = Number.isFinite(parsedGap) ? parsedGap : 6;
    if (!width) return;

    if (width <= 760) {
      for (let index = 0; index < items.length; index += 2) {
        const pair = items.slice(index, index + 2);
        const ratios = pair.map(item => Number(item.dataset.ratio) || 1);
        const usableWidth = pair.length === 2 ? width - gap : width;
        const height = pair.length === 2
          ? usableWidth / (ratios[0] + ratios[1])
          : Math.min(width / ratios[0], width * .78);
        pair.forEach((item, pairIndex) => {
          const itemWidth = ratios[pairIndex] * height;
          item.style.width = `${itemWidth}px`;
          item.style.height = `${height}px`;
          item.style.flexBasis = `${itemWidth}px`;
        });
      }
      return;
    }

    /* Computador: divide as fotografias em linhas cheias, com altura o mais perto possível
       da desejada (cerca de quatro verticais ou duas horizontais por linha). */
    const targetHeight = width * .35;
    const ratios = items.map(item => Number(item.dataset.ratio) || 1);
    const best = [{ cost: 0, start: 0, height: 0 }];
    for (let end = 1; end <= items.length; end += 1) {
      best[end] = { cost: Infinity, start: 0, height: 0 };
      let ratioSum = 0;
      for (let start = end - 1; start >= 0; start -= 1) {
        ratioSum += ratios[start];
        const height = (width - gap * (end - start - 1)) / ratioSum;
        const cost = best[start].cost + (end - start) * Math.log(height / targetHeight) ** 2;
        if (cost < best[end].cost) best[end] = { cost, start, height };
      }
    }
    for (let end = items.length; end > 0; end = best[end].start) {
      const height = Math.min(best[end].height, targetHeight * 1.4);
      for (let index = best[end].start; index < end; index += 1) {
        const itemWidth = ratios[index] * height;
        items[index].style.width = `${itemWidth}px`;
        items[index].style.height = `${height}px`;
        items[index].style.flexBasis = `${itemWidth}px`;
      }
    }
  }, []);

  const registerImage = useCallback((image: HTMLImageElement) => {
    const item = image.closest<HTMLElement>('.public-gallery-photo');
    if (!item || !image.naturalWidth || !image.naturalHeight) return;
    const ratio = image.naturalWidth / image.naturalHeight;
    item.dataset.ratio = String(ratio);
    item.dataset.orientation = ratio > 1.18 ? 'landscape' : ratio < .85 ? 'portrait' : 'square';
    requestAnimationFrame(layoutGalleryRows);
  }, [layoutGalleryRows]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const resizeAll = () => grid.querySelectorAll<HTMLImageElement>('.public-gallery-photo img').forEach(image => {
      /* No computador carregam logo, para as linhas não mudarem de lugar durante a leitura. */
      if (grid.clientWidth > 760) image.loading = 'eager';
      if (image.complete) registerImage(image);
    });
    resizeAll();
    const observer = new ResizeObserver(resizeAll);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [photos, registerImage]);

  return <>
    <div ref={gridRef} className="public-gallery-grid">
      {photos.map((photo, index) => <button
        className="public-gallery-photo vn-ob"
        key={photo.id}
        type="button"
        onClick={() => setActiveIndex(index)}
        aria-label={`Ampliar fotografia ${index + 1} de ${photos.length}`}
      >
        <span className="vn-cor vn-toque vn-foto"><span className="cl"><SitePhoto sizes="(max-width:760px) 50vw, 28vw" src={photo.image_url} alt={photo.alt_text || `Fotografia da galeria ${galleryTitle}`} loading="lazy" onLoad={event => registerImage(event.currentTarget)} /></span></span>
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
          <img src={before.image_url} alt="" />
        </button> : <span />}

        <figure key={current.id} className="public-gallery-current">
          <img src={current.image_url} alt={current.alt_text || `Fotografia ampliada da galeria ${galleryTitle}`} />
        </figure>

        {hasNeighbors && after ? <button className="public-gallery-neighbor public-gallery-neighbor-next" type="button" onClick={next} aria-label="Ver próxima fotografia">
          <img src={after.image_url} alt="" />
        </button> : <span />}
      </div>

      {hasNeighbors && <>
        <button className="public-gallery-arrow public-gallery-arrow-prev" type="button" onClick={previous} aria-label="Fotografia anterior">‹</button>
        <button className="public-gallery-arrow public-gallery-arrow-next" type="button" onClick={next} aria-label="Próxima fotografia">›</button>
      </>}
    </div>}
  </>;
}
