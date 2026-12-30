// Grava a marca de água nos píxeis da prova, com o mesmo desenho que a Área do Cliente mostra por cima.
// Contorno escuro + texto claro: visível tanto em zonas claras como escuras.
export async function watermarkProof(file) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  bitmap.close();
  drawMark(canvas);

  const blob = await new Promise(resolve => canvas.toBlob(resolve, file.type, .9));
  if (!blob) throw new Error('Não foi possível gravar a marca de água.');
  return new File([blob], file.name, { type: blob.type });
}

export function drawMark(canvas, { alpha = 1, lines = true } = {}) {
  const ctx = canvas.getContext('2d');
  ctx.globalAlpha = alpha;
  const scale = Math.max(canvas.width, canvas.height) / 560;
  const w = 120, h = 64;
  ctx.scale(scale, scale);
  ctx.font = '600 10px monospace';
  ctx.lineJoin = 'round';
  for (let y = 0; y * scale < canvas.height; y += h) {
    for (let x = 0; x * scale < canvas.width; x += w) {
      ctx.save();
      ctx.translate(x, y);
      ctx.setLineDash([2, 4]);
      ctx.strokeStyle = 'rgba(255,255,255,.3)';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w, h);
      ctx.moveTo(w, 0); ctx.lineTo(0, h);
      if (lines) ctx.stroke();
      ctx.setLineDash([]);
      ctx.translate(60, 32); ctx.rotate(-Math.PI / 9); ctx.translate(-60, -32);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(0,0,0,.3)';
      ctx.strokeText('PHOTOSRANGEL', 24, 36);
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.fillText('PHOTOSRANGEL', 24, 36);
      ctx.restore();
    }
  }
}
