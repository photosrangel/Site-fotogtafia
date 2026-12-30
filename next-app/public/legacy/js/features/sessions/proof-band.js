// Prova com faixa deslizante: um único JPG que abre sempre desfocado.
// Estrutura: [JPG desfocado][JPG nítido com marca discreta][4 bytes: tamanho do desfocado].
// Os navegadores ignoram o que vem depois do primeiro JPG, por isso o endereço direto,
// "guardar imagem" e as miniaturas mostram só a versão desfocada.
import { drawMark } from './proof-watermark.js';

const MAX_SIDE = 2048; // chega para ver no ecrã; o original em tamanho completo nunca é enviado
const BLUR_SIDE = 28;  // a versão desfocada nasce de uma miniatura deste tamanho

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

function resized(source, width, height) {
  const { canvas, ctx } = makeCanvas(width, height);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// Reduzir e voltar a ampliar por passos funciona em todos os navegadores
// (ctx.filter falha em silêncio em alguns) e apaga mesmo o detalhe.
function blurred(source) {
  const { width, height } = source;
  let step = source;
  while (Math.max(step.width, step.height) > BLUR_SIDE) step = resized(step, step.width / 2, step.height / 2);
  while (Math.max(step.width, step.height) * 2 < Math.max(width, height)) step = resized(step, step.width * 2, step.height * 2);
  return resized(step, width, height);
}

async function toJpeg(canvas) {
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .88));
  if (!blob) throw new Error('Não foi possível preparar a faixa deslizante.');
  return blob;
}

export async function makeBandProof(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const sharp = resized(bitmap, bitmap.width * scale, bitmap.height * scale);
  bitmap.close();
  const blurBlob = await toJpeg(blurred(sharp));
  drawMark(sharp, { alpha: .5, lines: false });
  const sharpBlob = await toJpeg(sharp);
  const size = new DataView(new ArrayBuffer(4));
  size.setUint32(0, blurBlob.size);
  return new File([blurBlob, sharpBlob, size.buffer], file.name, { type: 'image/jpeg' });
}

export const isBandProof = url => /-faixa\.jpg(\?|$)/.test(url || '');

export async function readBandProof(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const blob = await response.blob();
  const size = new DataView(await blob.slice(-4).arrayBuffer()).getUint32(0);
  return blob.slice(size, -4, 'image/jpeg');
}

export function showBlob(img, blob) {
  const url = URL.createObjectURL(blob);
  img.onload = img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}

// No Admin, o fotógrafo vê sempre a prova nítida.
export function revealBandProofs(root) {
  root?.querySelectorAll('img').forEach(img => {
    if (isBandProof(img.src)) readBandProof(img.src).then(blob => showBlob(img, blob)).catch(() => {});
  });
}
