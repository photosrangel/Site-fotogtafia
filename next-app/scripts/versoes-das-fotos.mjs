/*
 * Cria as versões leves das fotos que já estão no site: exibição (WebP 94, até 2560 px) e miniatura (600 px no lado menor).
 * Os originais nunca são alterados nem apagados. Sem --aplicar, só simula: nada é enviado nem gravado no banco.
 *
 *   node --env-file=<ficheiro local> scripts/versoes-das-fotos.mjs --backup "<pasta com fotos/>" [--aplicar] [--so=fotos|site-gallery]
 *
 * O ficheiro local tem SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY e fica fora do Git.
 * Os originais são lidos do backup. Só os que faltarem são baixados, uma vez, para o próprio backup.
 * Pode ser interrompido: o que já foi criado ou enviado não se repete.
 */
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';

const { values: args } = parseArgs({ options: { backup: { type: 'string' }, aplicar: { type: 'boolean', default: false }, so: { type: 'string' } } });
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
if (!args.backup || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Faltam --backup, SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY. Ver o início deste ficheiro.');
  process.exit(1);
}
const SOURCES = [
  { table: 'gallery_photos', column: 'image_url', bucket: 'site-gallery', cacheControl: '31536000' },
  { table: 'fotos', column: 'url', bucket: 'fotos', cacheControl: '3600' }
].filter(source => !args.so || source.bucket === args.so);
const KINDS = {
  display: { suffix: '-exibicao.webp', make: photo => photo.resize({ width: 2560, height: 2560, fit: 'inside', withoutEnlargement: true }).webp({ quality: 94, effort: 5 }) },
  thumb: { suffix: '-miniatura.webp', make: photo => photo.resize({ width: 600, height: 600, fit: 'outside', withoutEnlargement: true }).webp({ quality: 90, effort: 5 }) }
};
const STORAGE_LIMIT = 1e9;

const backup = resolve(args.backup);
const db = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const mb = bytes => `${(bytes / 1e6).toFixed(1)} MB`;
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
const sizeOf = path => stat(path).then(info => info.size, () => null);
// Grava com outro nome e só depois troca: uma interrupção nunca deixa um ficheiro a meio com o nome certo.
async function save(path, bytes) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(`${path}.parcial`, bytes);
  await rename(`${path}.parcial`, path);
}
async function pool(items, workers, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: workers }, async () => { while (queue.length) await work(queue.shift()); }));
}
async function readAll(table, columns) {
  const rows = [];
  for (;;) {
    const page = must(await db.from(table).select(columns).order('id').range(rows.length, rows.length + 999));
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}
async function listFolder(bucket, folder) {
  const files = [];
  for (;;) {
    const page = must(await db.storage.from(bucket).list(folder, { limit: 1000, offset: files.length, sortBy: { column: 'name', order: 'asc' } }));
    files.push(...page);
    if (page.length < 1000) return files;
  }
}
/* Todo o conteúdo do bucket, para saber o tamanho de cada ficheiro sem o baixar. */
async function listBucket(bucket) {
  const sizes = new Map(), folders = [''];
  await pool([0], 1, async () => {
    while (folders.length) {
      const batch = folders.splice(0, 8);
      await Promise.all(batch.map(async folder => {
        for (const item of await listFolder(bucket, folder)) {
          const path = folder ? `${folder}/${item.name}` : item.name;
          if (item.id) sizes.set(path, item.metadata?.size ?? 0); else folders.push(path);
        }
      }));
    }
  });
  return sizes;
}

console.log(args.aplicar ? 'A APLICAR: envia as versões leves e grava os endereços no banco.' : 'SIMULAÇÃO: nada é enviado nem gravado no banco.');
const photos = [], failures = [];
let storageNow = 0, skippedBand = 0, orphans = 0;
for (const bucket of ['site-gallery', 'fotos']) {
  const sizes = await listBucket(bucket);
  for (const size of sizes.values()) storageNow += size;
  const source = SOURCES.find(item => item.bucket === bucket);
  if (!source) continue;
  const marker = `/storage/v1/object/public/${bucket}/`;
  for (const row of await readAll(source.table, `id,${source.column},display_url,thumb_url`)) {
    const url = row[source.column] || '', at = url.indexOf(marker);
    const path = at < 0 ? null : decodeURIComponent(url.slice(at + marker.length).split('?')[0]);
    if (!path || !sizes.has(path)) { orphans += 1; continue; }
    if (path.endsWith('-faixa.jpg')) { skippedBand += 1; continue; } // recomprimir destruiria a faixa deslizante
    photos.push({ ...source, row, path, sizes, size: sizes.get(path), base: path.replace(/\.\w+$/, ''), local: join(backup, 'fotos', bucket, ...path.split('/')) });
  }
}

const missing = [];
for (const photo of photos) if (await sizeOf(photo.local) !== photo.size) missing.push(photo);
console.log(`${photos.length} fotos, ${mb(photos.reduce((sum, photo) => sum + photo.size, 0))} de originais. Storage atual: ${mb(storageNow)}.`);
if (skippedBand) console.log(`${skippedBand} provas com faixa deslizante ficam como estão.`);
if (orphans) console.log(`${orphans} registos sem ficheiro no Storage foram ignorados.`);
console.log(`Originais a baixar (gastam egress uma vez): ${missing.length}, ${mb(missing.reduce((sum, photo) => sum + photo.size, 0))}.`);
if (args.aplicar) await pool(missing, 2, async photo => {
  try {
    if (await sizeOf(photo.local) !== null) throw new Error('o backup tem outro ficheiro com este nome; não foi substituído');
    await save(photo.local, Buffer.from(await must(await db.storage.from(photo.bucket).download(photo.path)).arrayBuffer()));
  } catch (error) { failures.push(`${photo.path}: ${error.message}`); }
});

/* 1. Criar as versões na pasta "versoes-leves", dentro do backup. */
const totals = { before: 0, display: 0, thumb: 0, count: 0, kept: 0, toUpload: 0 };
const lines = ['foto;original (KB);exibição (KB);miniatura (KB)'];
await pool(photos, 4, async photo => {
  if (await sizeOf(photo.local) !== photo.size) return;
  try {
    photo.files = {};
    for (const [kind, { suffix, make }] of Object.entries(KINDS)) {
      const file = join(backup, 'versoes-leves', photo.bucket, ...`${photo.base}${suffix}`.split('/'));
      let size = await sizeOf(file);
      if (size === null) {
        const bytes = await make(sharp(await readFile(photo.local)).autoOrient()).toBuffer();
        await save(file, bytes);
        size = bytes.length;
      }
      const useful = size < photo.size; // mais pesada do que o original: o site continua a usar o original
      photo.files[kind] = useful ? { file, size, path: `${photo.base}${suffix}` } : null;
      totals[kind] += useful ? size : photo.size;
      if (!useful && kind === 'display') totals.kept += 1;
      if (useful && photo.sizes.get(photo.files[kind].path) !== size) totals.toUpload += size;
    }
    totals.before += photo.size;
    totals.count += 1;
    lines.push([photo.path, photo.size, photo.files.display?.size, photo.files.thumb?.size].map((value, i) => i ? (value ? Math.round(value / 1000) : 'original') : value).join(';'));
  } catch (error) { photo.files = null; failures.push(`${photo.path}: ${error.message}`); }
});
await save(join(backup, 'versoes-leves', 'relatorio.csv'), `\ufeff${lines.join('\n')}\n`);
const after = storageNow + totals.toUpload;
console.log(`Antes: ${mb(totals.before)} em ${totals.count} fotos. Depois: grades com ${mb(totals.thumb)}, ampliadas com ${mb(totals.display)}.`);
if (totals.kept) console.log(`${totals.kept} fotos continuam a abrir o original, porque a versão de exibição não seria mais leve.`);
console.log(`A enviar: ${mb(totals.toUpload)}. Storage depois: ${mb(after)} de 1000 MB.`);
console.log(`Relatório por foto: ${join(backup, 'versoes-leves', 'relatorio.csv')}`);

/* 2. Enviar e só depois gravar o endereço no banco. */
if (args.aplicar) {
  if (after > STORAGE_LIMIT * .9) throw new Error('O Storage ficaria demasiado perto de 1 GB. Nada foi enviado.');
  let done = 0;
  await pool(photos.filter(photo => photo.files), 4, async photo => {
    try {
      const bucket = db.storage.from(photo.bucket), changes = {};
      for (const [kind, version] of Object.entries(photo.files)) {
        if (!version) continue;
        // upsert só toca em nomes criados por este script, nunca num original.
        if (photo.sizes.get(version.path) !== version.size) must(await bucket.upload(version.path, await readFile(version.file), { contentType: 'image/webp', cacheControl: photo.cacheControl, upsert: true }));
        const { publicUrl } = bucket.getPublicUrl(version.path).data;
        if (photo.row[`${kind}_url`] !== publicUrl) changes[`${kind}_url`] = publicUrl;
      }
      if (Object.keys(changes).length) {
        const updated = must(await db.from(photo.table).update(changes).eq('id', photo.row.id).select('id'));
        if (updated.length !== 1) throw new Error('o registo já não existe no banco');
      }
      done += 1;
    } catch (error) { failures.push(`${photo.path}: ${error.message}`); }
  });
  console.log(`Concluídas: ${done} de ${photos.length} fotos.`);
}
if (failures.length) {
  console.error(`${failures.length} falhas (correr outra vez só repete o que falta):\n${failures.join('\n')}`);
  process.exitCode = 1;
}
