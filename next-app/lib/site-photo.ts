export const PHOTO_WIDTHS = [360, 480, 600, 760, 900, 1100, 1400];

/* Só fotografias do site público; qualquer outra morada fica como está. */
export function photoSrcSet(src: string) {
  const path = src.match(/^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\/site-gallery\/([^?#]+)$/)?.[1];
  return path && PHOTO_WIDTHS.map(width => `/foto/${width}/${path} ${width}w`).join(', ');
}
