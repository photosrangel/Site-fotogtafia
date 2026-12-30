'use client';

import type { ImgHTMLAttributes } from 'react';

/* Tem de coincidir com images.deviceSizes/imageSizes/qualities em next.config.ts. */
const WIDTHS = [384, 640, 960, 1440];
/* 95: abaixo disso os fundos escuros de estúdio ficam com faixas no degradê. */
const QUALITY = 95;

function resizedSet(src: string) {
  if (!/^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\/site-gallery\//.test(src)) return undefined;
  return WIDTHS.map(width => `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${QUALITY} ${width}w`).join(', ');
}

/* Volta à fotografia original se a versão reduzida falhar (por exemplo, limite do plano Vercel). */
function showOriginal(image: HTMLImageElement) {
  if (!image.srcset) return;
  image.removeAttribute('srcset');
  image.removeAttribute('sizes');
}

/* Miniatura do portefólio: o navegador escolhe o tamanho certo para o ecrã. O original não é alterado. */
export function SitePhoto({ src, sizes, alt, ...props }: ImgHTMLAttributes<HTMLImageElement> & { src: string; sizes: string }) {
  const srcSet = resizedSet(src);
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
