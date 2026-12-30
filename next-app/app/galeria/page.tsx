import type { Metadata, Viewport } from 'next';
import '../paginas.css';
import { GalleryExperience } from '@/components/gallery-experience';
import { Shell } from '@/components/home/shell';
import { getPublicGalleryData } from '@/lib/public-gallery';
import { getNativePageData } from '@/lib/site-content';

export const metadata: Metadata = { title: 'Galeria de retratos', description: 'Retratos femininos e ensaios fotográficos realizados em Vale de Cambra e arredores.', alternates: { canonical: '/galeria' }, openGraph: { title: 'Galeria de retratos — Rangel Santos Fotografia', description: 'Conheça sessões em estúdio, externas e corporativas.', url: '/galeria' } };
export const viewport: Viewport = { colorScheme: 'only light' };
export const revalidate = 30;

export default async function GalleryPage() {
  const [{ settings }, { trails, categories, galleries }] = await Promise.all([getNativePageData('galeria'), getPublicGalleryData()]);
  return <Shell active="/galeria" siteName={settings.site_name}>
    <main className="vn-gal vn-w">
      <GalleryExperience trails={trails} categories={categories} galleries={galleries}>
        <header className="vn-ti vn-topo-pag"><p id="gallery-eyebrow">Nossa</p><h1><span className="li"><span id="gallery-title">Galeria</span></span></h1></header>
      </GalleryExperience>
    </main>
  </Shell>;
}
