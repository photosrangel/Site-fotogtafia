export const PHOTO_WIDTHS = [360, 480, 600, 760, 900, 1100, 1400];

/* Só fotografias do site público; qualquer outra morada fica como está. */
const publicPath = (src: string) => src.match(/^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\/site-gallery\/([^?#]+)$/)?.[1];

/* Fotografia ampliada, entregue pela Vercel para não sair do Supabase a cada visita. */
export function enlargedPhoto(src: string) {
  const path = publicPath(src);
  return path ? `/foto/ampliada/${path}` : src;
}

export function photoSrcSet(src: string) {
  const path = publicPath(src);
  return path && PHOTO_WIDTHS.map(width => `/foto/${width}/${path} ${width}w`).join(', ');
}
