import { unstable_cache } from 'next/cache';

/* Largura e altura lidas do início do ficheiro, para a página reservar o espaço certo antes de a fotografia chegar. */
function sizeOf(b: Uint8Array): [number, number] | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const text = (at: number, length: number) => String.fromCharCode(...b.subarray(at, at + length));
  if (v.getUint16(0) === 0xffd8) {
    let turned = false;
    for (let at = 2; at + 9 < b.length;) {
      if (b[at] !== 0xff) return null;
      const kind = b[at + 1];
      if (kind === 0xff) { at += 1; continue; }
      const length = v.getUint16(at + 2);
      if (kind === 0xe1 && text(at + 4, 4) === 'Exif') {
        const tiff = at + 10, little = v.getUint16(tiff) === 0x4949, dir = tiff + v.getUint32(tiff + 4, little);
        for (let i = 0, n = v.getUint16(dir, little); i < n; i += 1) if (v.getUint16(dir + 2 + i * 12, little) === 0x0112) turned = v.getUint16(dir + 10 + i * 12, little) > 4;
      }
      if (kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind)) {
        const height = v.getUint16(at + 5), width = v.getUint16(at + 7);
        return turned ? [height, width] : [width, height];
      }
      at += 2 + length;
    }
    return null;
  }
  if (text(1, 3) === 'PNG') return [v.getUint32(16), v.getUint32(20)];
  if (text(8, 4) === 'WEBP') {
    const kind = text(12, 4);
    if (kind === 'VP8X') return [1 + (b[24] | b[25] << 8 | b[26] << 16), 1 + (b[27] | b[28] << 8 | b[29] << 16)];
    if (kind === 'VP8 ') return [v.getUint16(26, true) & 0x3fff, v.getUint16(28, true) & 0x3fff];
    if (kind === 'VP8L') { const bits = v.getUint32(21, true); return [1 + (bits & 0x3fff), 1 + (bits >> 14 & 0x3fff)]; }
  }
  return null;
}

const cached = unstable_cache(async (url: string) => {
  const response = await fetch(url, { headers: { Range: 'bytes=0-131071' }, cache: 'no-store', signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error(`fotografia ${response.status}`);
  const size = sizeOf(new Uint8Array(await response.arrayBuffer()));
  if (!size?.[0] || !size[1]) throw new Error('formato desconhecido');
  return size[0] / size[1];
}, ['photo-ratio-v1'], { revalidate: false });

/* Sem medida, assume 4:5; o navegador corrige quando a fotografia carrega. */
export const photoRatio = (url: string) => cached(url).catch(() => .8);

/* As beiras de cima da fotografia são lisas (fundo de estúdio)? Só assim podem ser prolongadas até às margens da capa. */
export const plainEdges = unstable_cache(async (url: string): Promise<boolean> => {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000), cache: 'no-store' });
    if (!response.ok) return false;
    const { default: sharp } = await import('sharp');
    const side = 100;
    const pixels = await sharp(await response.arrayBuffer()).rotate().greyscale().resize(side, side, { fit: 'fill' }).raw().toBuffer();
    return [0, side - 3].every(left => {
      const rows = Array.from({ length: 60 }, (_, row) => {
        const at = (row + 2) * side + left;
        return (pixels[at] + pixels[at + 1] + pixels[at + 2]) / 3;
      });
      return Math.max(...rows) - Math.min(...rows) < 53;
    });
  } catch { return false; }
}, ['photo-plain-edges-3'], { revalidate: false });
