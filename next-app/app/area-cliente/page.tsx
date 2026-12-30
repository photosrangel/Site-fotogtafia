import type { Metadata, Viewport } from 'next';
import '../cliente.css';
import { Shell } from '@/components/home/shell';
import { NativeClientArea } from '@/components/native-client-area';
import { getPublicGalleryData } from '@/lib/public-gallery';
import { getPublishedDesignConfig } from '@/lib/published-design';
import { getNativePageData } from '@/lib/site-content';

export const metadata: Metadata = { title: 'Área do Cliente', robots: { index: false, follow: false } };
export const viewport: Viewport = { colorScheme: 'only light' };
export const revalidate = 30;

/* Fotografia da entrada, já publicada na galeria. A que for escolhida no Admin passa à frente. */
const PHOTO = '-0139-editar.jpg';

export default async function ClientAreaPage() {
  const [design, { settings }, { galleries }] = await Promise.all([getPublishedDesignConfig() as Promise<Record<string, unknown>>, getNativePageData('contato'), getPublicGalleryData()]);
  const own = typeof design.client_access_image === 'string' && design.client_access_image.trim();
  const photos = galleries.flatMap(gallery => gallery.photos.map(photo => photo.image_url));
  const photo = own ? undefined : photos.find(url => url.endsWith(PHOTO)) || galleries[0]?.cover_url || photos[0];
  return <Shell dark="both" active="/area-cliente" siteName={settings.site_name} invite={false}><NativeClientArea photo={photo}/></Shell>;
}
