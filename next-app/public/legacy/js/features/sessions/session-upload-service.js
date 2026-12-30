import { uploadToBucket, getPublicUrlFromBucket, removeFromBucket } from '../../core/storage-service.js';
import { createSessionPhoto } from './session-photos-repository.js';
import { watermarkProof } from './proof-watermark.js';

export async function uploadSessionPhoto({ bucket, path, file, sessionId, type, sortOrder }) {
  // "-marca" no nome diz à Área do Cliente que a marca já está na imagem.
  const uploadPath = type === 'prova' ? path.replace(/(\.\w+)$/, '-marca$1') : path;
  if (type === 'prova') {
    // Sem marca, a prova não é enviada: nunca cair para o original limpo.
    try { file = await watermarkProof(file); }
    catch (error) { return { error, stage: 'upload' }; }
  }
  const upload = await uploadToBucket(bucket, uploadPath, file, { upsert: false });
  if (upload.error) return { error: upload.error, stage: 'upload' };

  const { data } = getPublicUrlFromBucket(bucket, uploadPath);
  const result = await createSessionPhoto({
    ensaio_id: sessionId,
    url: data.publicUrl,
    tipo: type,
    ordem: sortOrder
  });

  if (result.error) {
    await removeFromBucket(bucket, [uploadPath]).catch(() => {});
    return { error: result.error, stage: 'database' };
  }
  return { data: { path:uploadPath, publicUrl: data.publicUrl }, error: null };
}
