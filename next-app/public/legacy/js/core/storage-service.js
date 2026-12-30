// Adaptador do Storage atual.
// Centralizar essas operações permite trocar Supabase Storage por Cloudinary
// posteriormente sem reescrever a interface do Admin.
import { supabase } from './supabase-client.js';

export async function uploadToBucket(bucket, path, file, options = { upsert: false }) {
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

// Nomes das versões leves, sempre ao lado do original.
export function photoVersionPaths(path) {
  const base = path.replace(/\.\w+$/, '');
  return { display: `${base}-exibicao.webp`, thumb: `${base}-miniatura.webp` };
}

// Apagar uma foto apaga também as versões leves. Nomes que não existem são ignorados pelo Storage.
export async function removeFromBucket(bucket, paths) {
  const all = [...new Set(paths.flatMap(path => [path, ...Object.values(photoVersionPaths(path))]))];
  const removed = [];
  for (let i = 0; i < all.length; i += 1000) {
    const { data, error } = await supabase.storage.from(bucket).remove(all.slice(i, i + 1000));
    if (error) return { data: removed, error };
    removed.push(...(data || []));
  }
  return { data: removed, error: null };
}

// Miniatura das fotos públicas feita pelo próprio site (app/foto).
export function publicThumbUrl(url, width = 480) {
  return (url || '').replace(/^https:\/\/[^/]+\/storage\/v1\/object\/public\/site-gallery\//, `/foto/${width}/`);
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
