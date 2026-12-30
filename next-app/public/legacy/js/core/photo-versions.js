// Versões leves criadas no navegador antes do envio: exibição (até 2560 px) e miniatura (600 px no lado menor).
// Sem filtros nem nitidez artificial. O original é enviado como está.
import { uploadToBucket, getPublicUrlFromBucket, photoVersionPaths } from './storage-service.js';

export const PUBLIC_CACHE = '31536000'; // 1 ano: cada foto tem um nome único
export const PRIVATE_CACHE = '3600';    // 1 hora, como os endereços das fotos privadas

async function toWebp(bitmap, ratio, quality) {
  const scale = Math.min(1, ratio);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
  // O Safari não cria WebP e devolve PNG.
  return blob?.type === 'image/webp' ? blob : null;
}

// Uma versão que não seja mais leve do que o original não serve para nada.
export async function makePhotoVersions(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const { width, height } = bitmap;
  try {
    const [display, thumb] = [await toWebp(bitmap, 2560 / Math.max(width, height), .94), await toWebp(bitmap, 600 / Math.min(width, height), .9)];
    return { display: display?.size < file.size ? display : null, thumb: thumb?.size < file.size ? thumb : null };
  } finally { bitmap.close(); }
}

// Nunca impede o envio da foto: sem versões, o site mostra o original.
export async function uploadPhotoVersions({ bucket, path, file, cacheControl }) {
  const urls = { display_url: null, thumb_url: null };
  try {
    const versions = await makePhotoVersions(file);
    const paths = photoVersionPaths(path);
    for (const kind of ['display', 'thumb']) {
      if (!versions[kind]) continue;
      const { error } = await uploadToBucket(bucket, paths[kind], versions[kind], { upsert: false, contentType: 'image/webp', cacheControl });
      if (!error) urls[`${kind}_url`] = getPublicUrlFromBucket(bucket, paths[kind]).data.publicUrl;
    }
  } catch (error) { console.warn('[fotos] versões leves não criadas:', error); }
  return urls;
}
