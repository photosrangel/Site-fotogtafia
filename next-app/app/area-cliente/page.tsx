import type { Metadata, Viewport } from 'next';
import '../cliente.css';
import { Shell } from '@/components/home/shell';
import { NativeClientArea } from '@/components/native-client-area';
import { getPublishedDesignConfig } from '@/lib/published-design';
import { getNativePageData } from '@/lib/site-content';

export const metadata: Metadata = { title: 'Área do Cliente', robots: { index: false, follow: false } };
export const viewport: Viewport = { colorScheme: 'only light' };
export const revalidate = 30;

export default async function ClientAreaPage() {
  const [design, { settings }] = await Promise.all([getPublishedDesignConfig() as Promise<Record<string, unknown>>, getNativePageData('contato')]);
  // Sem fotografia escolhida no Admin, a entrada leva o R/S esbatido no fundo.
  const mark = !(typeof design.client_access_image === 'string' && design.client_access_image.trim());
  return <Shell dark="both" active="/area-cliente" siteName={settings.site_name} invite={false}><NativeClientArea mark={mark}/></Shell>;
}
