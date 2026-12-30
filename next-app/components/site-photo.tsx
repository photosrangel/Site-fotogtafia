'use client';

import type { ImgHTMLAttributes } from 'react';
import { photoSrcSet } from '@/lib/site-photo';

/* Volta à fotografia original se a versão reduzida falhar. */
function showOriginal(image: HTMLImageElement) {
  if (!image.srcset) return;
  image.removeAttribute('srcset');
  image.removeAttribute('sizes');
}

/* Ao abrir a página, uma miniatura guardada no navegador pode ainda parecer vazia: só conta como falha se falhar mesmo. */
function confirmFailure(image: HTMLImageElement) {
  if (!image.srcset || !image.currentSrc) return;
  const test = new Image();
  test.onerror = () => showOriginal(image);
  test.src = image.currentSrc;
}

/* Miniatura do portefólio: o navegador escolhe o tamanho certo para o ecrã. O original não é alterado. */
export function SitePhoto({ src, sizes, alt, ...props }: ImgHTMLAttributes<HTMLImageElement> & { src: string; sizes: string }) {
  const srcSet = photoSrcSet(src);
  return <img
    {...props}
    alt={alt || ''}
    sizes={srcSet ? sizes : undefined}
    srcSet={srcSet}
    src={src}
    ref={image => { if (image?.complete && !image.naturalWidth) confirmFailure(image); }}
    onError={event => showOriginal(event.currentTarget)}
  />;
}
