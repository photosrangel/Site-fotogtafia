'use client';

import type { ImgHTMLAttributes } from 'react';
import { photoSrcSet } from '@/lib/site-photo';

/* Volta à fotografia original se a versão reduzida falhar. */
function showOriginal(image: HTMLImageElement) {
  if (!image.srcset) return;
  image.removeAttribute('srcset');
  image.removeAttribute('sizes');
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
    ref={image => { if (image?.complete && !image.naturalWidth) showOriginal(image); }}
    onError={event => showOriginal(event.currentTarget)}
  />;
}
