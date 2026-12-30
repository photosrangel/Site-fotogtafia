import type { Metadata, Viewport } from 'next';
import '../paginas.css';
import { GalleryExperience } from '@/components/gallery-experience';
import { Shell } from '@/components/home/shell';
import { homeCategories } from '@/lib/home-photos';
import { getPublicGalleryData } from '@/lib/public-gallery';
import { getNativePageData } from '@/lib/site-content';

export const metadata: Metadata = { title: 'Galeria de retratos', description: 'Retratos femininos e ensaios fotográficos realizados em Vale de Cambra e arredores.', alternates: { canonical: '/galeria' }, openGraph: { title: 'Galeria de retratos — Rangel Santos Fotografia', description: 'Conheça sessões em estúdio, externas e corporativas.', url: '/galeria' } };
export const viewport: Viewport = { colorScheme: 'only light' };
export const revalidate = 30;

export default async function GalleryPage() {
  const [{ settings }, { trails, categories, galleries }] = await Promise.all([getNativePageData('galeria'), getPublicGalleryData()]);
  const categoryPhotos = homeCategories(categories, galleries).map(({ slug, photo, focus }) => ({ slug, photo, focus }));
  return <Shell active="/galeria" siteName={settings.site_name}>
    <main className="vn-gal">
      <header className="vn-gal-capa">
        <div className="bloco"><p id="gallery-eyebrow">Nossa</p><h1 className="vn-ti"><span className="li"><span id="gallery-title">Galeria</span></span></h1></div>
        <img className="figura" src="/images/capa/tamyris-santana.webp" srcSet="/images/capa/tamyris-santana-800.webp 800w, /images/capa/tamyris-santana.webp 1600w" sizes="(max-width:900px) 110vw, 48vw" width={1600} height={2180} alt="Retrato corporativo de Tamyris Santana em estúdio"/>
        <a className="seta vn-toque" href="#tipos" aria-label="Ver os tipos de ensaio"><span aria-hidden="true">↓</span></a>
      </header>
      <GalleryExperience trails={trails} categories={categories} galleries={galleries} categoryPhotos={categoryPhotos}/>
    </main>
  </Shell>;
}
