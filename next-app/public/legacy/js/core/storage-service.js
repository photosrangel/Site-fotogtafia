// Adaptador do Storage atual.
// Centralizar essas operações permite trocar Supabase Storage por Cloudinary
// posteriormente sem reescrever a interface do Admin.
import { supabase } from './supabase-client.js';
import { SITE_GALLERY_BUCKET } from './admin-config.js';
import { optimizeSitePhoto } from './site-photo-optimizer.js';

export async function uploadToBucket(bucket, path, file, options = { upsert: false }) {
  // Só o site público. As fotografias das clientes (bucket "fotos") nunca são alteradas aqui.
  if (bucket === SITE_GALLERY_BUCKET && !path.startsWith('site-identity/')) {
    file = await optimizeSitePhoto(file);
    // O nome de cada envio é único, por isso o navegador pode guardar a fotografia por um ano.
    options = { ...options, cacheControl: '31536000' };
  }
  return supabase.storage.from(bucket).upload(path, file, options);
}

export function getPublicUrlFromBucket(bucket, path) {
  return supabase.storage.from(bucket).getPublicUrl(path);
}

export async function createSignedUrlFromBucket(bucket, path, expiresIn = 3600) {
  return supabase.storage.from(bucket).createSignedUrl(path, expiresIn);
}

export async function createSignedUrlsFromBucket(bucket, paths, expiresIn = 3600) {
  if (!paths?.length) return { data: [], error: null };
  return supabase.storage.from(bucket).createSignedUrls(paths, expiresIn);
}

export async function removeFromBucket(bucket, paths) {
  return supabase.storage.from(bucket).remove(paths);
}

// Sem limite indicado, o Supabase devolve só 100 arquivos. 1000 é o máximo por pedido.
export async function listBucketFolder(bucket, path) {
  return supabase.storage.from(bucket).list(path, { limit: 1000 });
}

export function storagePathForBucket(url, bucket) {
  const value = url || '';
  const markers = [
    `/storage/v1/object/public/${bucket}/`,
    `/storage/v1/object/sign/${bucket}/`,
    `/storage/v1/object/authenticated/${bucket}/`
  ];
  for (const marker of markers) {
    const index = value.indexOf(marker);
    if (index !== -1) {
      return decodeURIComponent(value.slice(index + marker.length).split('?')[0]);
    }
  }
  return null;
}
