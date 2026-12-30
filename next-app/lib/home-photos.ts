import type { PublicCategory, PublicGallery } from '@/lib/public-gallery';

/*
 * Fotografias escolhidas para a página inicial, pelo fim do nome do ficheiro.
 * Se alguma for apagada ou despublicada no Admin, entra outra do mesmo tipo de ensaio.
 */
const CATEGORY_PHOTOS: Record<string, { file: string; y: number }> = {
  estudio: { file: '-img-1534.jpg', y: 30 },
  externo: { file: '-0126-editar.jpg', y: 30 },
  corporativo: { file: '-0001-cr3-dxo-deepprimexd-editar.jpg', y: 25 },
  autoestima: { file: '-00059-editar.jpg', y: 30 },
  sensual: { file: '-0039-editar.jpg', y: 30 }
};
const FEATURED = { file: '-img-9590.jpg', text: 'Ensaio externo, à noite.', alt: 'encostada a uma parede de madeira com luz vermelha', focus: '78% 50%' };

export type HomeCategory = { slug: string; name: string; gallery: string; href: string; photo: string; focus: string };

export function homeCategories(categories: PublicCategory[], galleries: PublicGallery[]): HomeCategory[] {
  return categories.flatMap(category => {
    const own = galleries.filter(gallery => gallery.categorySlug === category.slug);
    if (!own.length) return [];
    const chosen = CATEGORY_PHOTOS[category.slug];
    const gallery = chosen && own.find(item => item.photos.some(photo => photo.image_url.endsWith(chosen.file)));
    const photo = gallery?.photos.find(item => item.image_url.endsWith(chosen.file));
    const base = { slug: category.slug, name: category.name };
    if (gallery && photo) return [{ ...base, gallery: gallery.title, href: `/galeria/${gallery.slug}`, photo: photo.image_url, focus: `50% ${chosen.y}%` }];
    const other = own[own.length - 1];
    return [{ ...base, gallery: other.title, href: `/galeria/${other.slug}`, photo: other.cover_url || other.photos[0].image_url, focus: `${other.cover_focus_x ?? 50}% ${other.cover_focus_y ?? 50}%` }];
  }).slice(0, 5);
}

export function homeFeatured(galleries: PublicGallery[], used: string[]) {
  for (const gallery of galleries) {
    const photo = gallery.photos.find(item => item.image_url.endsWith(FEATURED.file));
    if (photo) return { title: gallery.title, slug: gallery.slug, photo: photo.image_url, alt: `${gallery.title} ${FEATURED.alt}`, text: FEATURED.text, focus: FEATURED.focus };
  }
  const gallery = galleries.find(item => !used.includes(item.slug));
  return gallery && { title: gallery.title, slug: gallery.slug, photo: gallery.cover_url || gallery.photos[0].image_url, alt: `Ensaio de ${gallery.title}`, text: `Ensaio ${gallery.categoryName}`, focus: `${gallery.cover_focus_x ?? 50}% ${gallery.cover_focus_y ?? 50}%` };
}
