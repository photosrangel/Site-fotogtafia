import type { VisualOverride } from '@/lib/published-design';

/*
 * Os ajustes de tamanho e posição guardados no Admin foram afinados para o desenho anterior.
 * Aqui esses valores são o ponto zero do desenho novo: iguais a estes, nada muda;
 * a partir deles, os controlos do Admin aumentam, diminuem e deslocam como sempre.
 * As mesmas medidas estão em app/inicio.css (tamanho natural de cada texto).
 */
export const HOME_BASE = {
  'hero-title': { pc: { size: 176, y: -62 }, tel: { size: 142, y: 10 } },
  'hero-eyebrow': { pc: { size: 100, y: -54 }, tel: { size: 100, y: -54 } },
  'hero-description': { pc: { size: 105, y: -29 }, tel: { size: 94, y: 18 } }
} as const;
type Id = keyof typeof HOME_BASE;

function merged(override: VisualOverride | undefined, tel: boolean) {
  const o = { ...override, ...(tel ? override?.mobile : {}) };
  const raw = Number(o.size_scale ?? (o.size === 'small' ? 86 : o.size === 'large' ? 114 : 100));
  return { bold: o.bold, italic: o.italic, align: o.align, x: Number(o.x) || 0, y: Number(o.y) || 0, size: Number.isFinite(raw) ? Math.min(tel ? 160 : 250, Math.max(50, raw)) : 100 };
}

const text = (o: ReturnType<typeof merged>) => `${o.bold ? 'font-weight:700;' : ''}${o.italic ? 'font-style:italic;' : ''}${o.align ? `text-align:${o.align};` : ''}`;

/* Enviado pelo servidor para que os textos já apareçam no lugar certo, sem saltos. */
export function homeVisualCss(overrides: Record<string, VisualOverride>) {
  const rules = (tel: boolean) => {
    const key = tel ? 'tel' : 'pc';
    const title = merged(overrides['hero-title'], tel);
    const base = HOME_BASE['hero-title'][key];
    const css = [`.vn .vn-camada{--esc:${(title.size / base.size).toFixed(4)};translate:${title.x}px ${title.y - base.y}px;${text(title)}}`];
    for (const id of ['hero-eyebrow', 'hero-description'] as Id[]) {
      const o = merged(overrides[id], tel);
      // Depois de o site arrancar, components/published-visual-design.tsx aplica os mesmos valores.
      css.push(`html:not([data-react-hydrated]) #${id}{font-size:calc(var(--natural)*${o.size / 100});translate:${o.x}px ${o.y}px;${text(o)}}`);
    }
    return css.join('');
  };
  return `${rules(false)}@media(max-width:520px){${rules(true)}}`;
}
