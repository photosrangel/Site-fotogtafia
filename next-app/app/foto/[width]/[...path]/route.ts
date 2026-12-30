import sharp from 'sharp';
import { PHOTO_WIDTHS } from '@/lib/site-photo';

/*
 * Miniaturas do portefólio fiéis à fotografia: metade, um quarto... do original,
 * em JPEG 95 sem perda de cor. Sem filtros de nitidez nem qualquer retoque (pedido do Rangel).
 * Se metade já não chegar para o ecrã, segue o próprio original.
 * O resultado fica guardado na CDN por um ano: o nome de cada fotografia é único.
 */
/* A Vercel não entrega respostas de função acima de 4,5 MB. */
const MAX_BYTES = 4_000_000;
const YEAR = 'public, max-age=31536000, s-maxage=31536000, immutable';

export const maxDuration = 30;

const BUCKET_URL = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/site-gallery/`;

const toOriginal = (location: string, cache: string) => new Response(null, { status: 307, headers: { Location: location, 'Cache-Control': cache } });

export async function GET(_request: Request, { params }: { params: Promise<{ width: string; path: string[] }> }) {
  const { width: rawWidth, path } = await params;
  const width = PHOTO_WIDTHS.find(item => String(item) === rawWidth);
  const parts = path.map(part => { try { return decodeURIComponent(part); } catch { return ''; } });
  const enlarged = rawWidth === 'ampliada';
  if ((!width && !enlarged) || parts.some(part => !part || part === '.' || part === '..' || /[\\/]/.test(part))) {
    return new Response('Não encontrado', { status: 404 });
  }

  const original = BUCKET_URL + parts.map(encodeURIComponent).join('/');
  try {
    /* Guardada entre publicações: sem isto, cada publicação voltava a buscar todas as fotografias ao Supabase. */
    const source = await fetch(original, { cache: 'force-cache' });
    if (!source.ok) return new Response('Não encontrado', { status: 404, headers: { 'Cache-Control': 'no-store' } });
    const bytes = await source.arrayBuffer();
    /* O próprio ficheiro, sem o alterar, entregue pela Vercel: um reencaminhamento gastaria o Supabase em cada visita. */
    const untouched = () => {
      const type = source.headers.get('content-type') || '';
      if (bytes.byteLength > MAX_BYTES || !/^image\/(jpeg|png|webp|avif|gif)$/.test(type)) return toOriginal(original, YEAR);
      return new Response(bytes, { headers: { 'Content-Type': type, 'Cache-Control': YEAR } });
    };
    if (!width) return untouched();
    const photo = sharp(bytes).rotate();
    const { autoOrient: { width: fullWidth, height: fullHeight } } = await photo.metadata();
    /* Caixa 4:5: uma fotografia deitada também tem de encher a moldura sem ser ampliada. */
    let divisor = 1;
    while (fullWidth / (divisor * 2) >= width && fullHeight / (divisor * 2) >= width * 1.25) divisor *= 2;
    if (divisor === 1) return untouched();

    const image = await photo
      .resize(Math.round(fullWidth / divisor), Math.round(fullHeight / divisor), { fit: 'fill', fastShrinkOnLoad: false })
      .jpeg({ quality: 95, chromaSubsampling: '4:4:4', mozjpeg: true })
      .toBuffer();
    return new Response(new Uint8Array(image), {
      headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': YEAR }
    });
  } catch (error) {
    console.error('[foto] miniatura indisponível, a usar o original:', error);
    return toOriginal(original, 'no-store');
  }
}
