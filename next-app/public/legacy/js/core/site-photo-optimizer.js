// Deixa leves as fotografias enviadas para o site público, antes do envio.
// Só atua acima destes limites: fotografias já exportadas à medida seguem intactas.
const LONG_SIDE = 2400;
const SHORT_SIDE = 1600; // Fotografias muito altas ou largas não ficam estreitas demais para um ecrã grande.
const MAX_BYTES = 1024 * 1024;

function hasTransparency(canvas) {
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 255) return true;
  return false;
}

export async function optimizeSitePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file?.type)) return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const scale = Math.min(1, Math.max(
      LONG_SIDE / Math.max(bitmap.width, bitmap.height),
      SHORT_SIDE / Math.min(bitmap.width, bitmap.height)
    ));
    if (scale === 1 && file.size <= MAX_BYTES) return file;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    // JPEG não tem transparência: nesse caso mantém o formato.
    const type = file.type !== 'image/jpeg' && hasTransparency(canvas) ? file.type : 'image/jpeg';
    const blob = await new Promise(resolve => canvas.toBlob(resolve, type, .92));
    return blob && blob.size < file.size ? new File([blob], file.name, { type: blob.type }) : file;
  } catch (error) {
    console.warn('[site] fotografia enviada sem otimizar:', error);
    return file;
  } finally {
    bitmap?.close();
  }
}
