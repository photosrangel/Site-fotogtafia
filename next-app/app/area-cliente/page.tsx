import type { Metadata, Viewport } from 'next';
import '../cliente.css';
import { Shell } from '@/components/home/shell';
import { NativeClientArea } from '@/components/native-client-area';
import { getPublishedDesignConfig } from '@/lib/published-design';
import { getNativePageData } from '@/lib/site-content';

export const metadata: Metadata = { title: 'Área do Cliente', robots: { index: false, follow: false } };
export const viewport: Viewport = { colorScheme: 'only light' };
export const revalidate = 30;

/* Fundo da entrada: seda escura, desenhada para o site. A fotografia escolhida no Admin passa à frente. */
const BACKDROP = { wide: '/images/capa/acesso-seda.webp', tall: '/images/capa/acesso-seda-cel.webp' };
const TALL = '(max-width: 900px) and (orientation: portrait), (max-width: 600px)';

export default async function ClientAreaPage() {
  const [design, { settings }] = await Promise.all([getPublishedDesignConfig() as Promise<Record<string, unknown>>, getNativePageData('contato')]);
  const own = typeof design.client_access_image === 'string' && design.client_access_image.trim();
  return <Shell dark="both" active="/area-cliente" siteName={settings.site_name} invite={false}>
    {!own && <><link rel="preload" as="image" href={BACKDROP.tall} media={TALL}/><link rel="preload" as="image" href={BACKDROP.wide} media="(min-width: 901px), (min-width: 601px) and (orientation: landscape)"/></>}
    <NativeClientArea backdrop={own ? undefined : BACKDROP} tall={TALL}/>
  </Shell>;
}
