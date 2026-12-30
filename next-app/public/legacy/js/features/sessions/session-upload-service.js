import { uploadToBucket, getPublicUrlFromBucket, removeFromBucket } from '../../core/storage-service.js';
import { PRIVATE_CACHE, uploadPhotoVersions } from '../../core/photo-versions.js';
import { createSessionPhoto } from './session-photos-repository.js';
import { watermarkProof } from './proof-watermark.js';
import { makeBandProof } from './proof-band.js';

export async function uploadSessionPhoto({ bucket, path, file, sessionId, type, sortOrder, protection = 'marca' }) {
  const band = protection === 'faixa';
  // "-marca" ou "-faixa" no nome diz à Área do Cliente que proteção a imagem traz.
  const uploadPath = type === 'prova' ? path.replace(/(\.\w+)$/, band ? '-faixa.jpg' : '-marca$1') : path;
  if (type === 'prova') {
    // Sem proteção, a prova não é enviada: nunca cair para o original limpo.
    try { file = await (band ? makeBandProof : watermarkProof)(file); }
    catch (error) { return { error, stage: 'upload' }; }
  }
  const upload = await uploadToBucket(bucket, uploadPath, file, { upsert: false, cacheControl: PRIVATE_CACHE });
  if (upload.error) return { error: upload.error, stage: 'upload' };

  const { data } = getPublicUrlFromBucket(bucket, uploadPath);
  // Aqui `file` já traz a marca de água. A prova com faixa é um ficheiro especial: não pode ser recomprimida.
  const versions = type === 'prova' && band ? {} : await uploadPhotoVersions({ bucket, path: uploadPath, file, cacheControl: PRIVATE_CACHE });
  const result = await createSessionPhoto({
    ensaio_id: sessionId,
    url: data.publicUrl,
    ...versions,
    tipo: type,
    ordem: sortOrder
  });

  if (result.error) {
    await removeFromBucket(bucket, [uploadPath]).catch(() => {});
    return { error: result.error, stage: 'database' };
  }
  return { data: { path:uploadPath, publicUrl: data.publicUrl }, error: null };
}
