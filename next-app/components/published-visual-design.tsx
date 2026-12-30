'use client';

import { useEffect } from 'react';
import type { VisualOverride } from '@/lib/published-design';

type VisualElement = HTMLElement & { __publishedBaseFontSizes?: Record<string, number> };

function scaleFor(override: VisualOverride, mobile = false) {
  const applied = mobile ? { ...override, ...(override.mobile || {}) } : override;
  const legacyScale = applied.size === 'small' ? 86 : applied.size === 'large' ? 114 : 100;
  const rawScale = Number(applied.size_scale ?? legacyScale);
  const maximumScale = mobile ? 160 : 250;
  return Number.isFinite(rawScale) ? Math.max(50, Math.min(maximumScale, rawScale)) : 100;
}

function getBaseFontSize(element: VisualElement, mobile: boolean) {
  // Por largura: ao redimensionar a janela, o tamanho volta a partir da medida natural desse ecrã.
  const key = `${mobile ? 'mobile' : 'desktop'}-${element.ownerDocument.defaultView?.innerWidth}`;
  element.__publishedBaseFontSizes ||= {};
  if (!element.__publishedBaseFontSizes[key]) {
    const previous = element.style.fontSize;
    element.style.removeProperty('font-size');
    element.__publishedBaseFontSizes[key] = parseFloat(element.ownerDocument.defaultView?.getComputedStyle(element).fontSize || '') || 16;
    element.style.fontSize = previous;
  }
  return element.__publishedBaseFontSizes[key];
}

/*
 * Estes ids têm um campo de conteúdo dedicado (content.hero.*) que já é
 * a fonte da verdade — são publicados diretamente pelo botão "Publicar
 * alterações no site" via publishDesignContent(). Para eles, NUNCA
 * aplicamos o texto vindo de inline_styles aqui: esse texto pode ser
 * uma sobra antiga de uma publicação passada, e sempre priorizá-lo
 * travava o título (e outros campos do hero) mesmo depois de o texto
 * novo já estar salvo corretamente no banco. inline_styles continua
 * controlando o ESTILO desses campos (negrito/itálico/tamanho/
 * alinhamento/posição) normalmente — só o texto é ignorado aqui.
 */
const LOCKED_CLIENT_ACCESS_IDS = new Set([
  'client-visual-text',
  'client-access-eyebrow',
  'client-access-title-main',
  'client-access-title-emphasis',
  'client-access-description',
  'client-login-label',
  'client-password-label',
  'client-access-submit',
  'client-access-secure-text',
]);

const CONTENT_MANAGED_TEXT_IDS = new Set([
  'hero-title',
  'hero-eyebrow',
  'hero-description',
  'hero-primary-button',
  'hero-secondary-button',
  'recent-work-eyebrow',
  'recent-work-title',
  'recent-work-button',
]);

function applyToDocument(doc: Document, overrides: Record<string, VisualOverride>) {
  if (doc.documentElement?.dataset.designPreviewActive === '1') return;
  const lockClientAccessCover = doc.body?.classList.contains('client-area-premium');
  for (const [id, override] of Object.entries(overrides)) {
    if (lockClientAccessCover && LOCKED_CLIENT_ACCESS_IDS.has(id)) continue;
    const element = doc.getElementById(id) as VisualElement | null;
    if (!element) continue;
    const mobile = doc.defaultView?.matchMedia?.('(max-width: 520px)').matches;
    const applied = mobile ? { ...override, ...(override.mobile || {}) } : override;
    if (
      !CONTENT_MANAGED_TEXT_IDS.has(id) &&
      typeof override.text === 'string' &&
      element.dataset.publishedText !== override.text &&
      element.textContent !== override.text
    ) element.textContent = override.text;
    element.style.fontWeight = applied.bold ? '700' : '';
    element.style.fontStyle = applied.italic ? 'italic' : '';
    element.style.textAlign = applied.align || '';
    const sizeScale = scaleFor(override, Boolean(mobile));
    element.style.fontSize = sizeScale === 100 ? '' : `${getBaseFontSize(element, Boolean(mobile)) * sizeScale / 100}px`;
    const x = Number(applied.x || 0);
    const y = Number(applied.y || 0);
    element.style.translate = x || y ? `${x}px ${y}px` : '';
  }

  doc.querySelectorAll<HTMLIFrameElement>('iframe.legacy-frame').forEach(frame => {
    const applyFrame = () => {
      try { if (frame.contentDocument) applyToDocument(frame.contentDocument, overrides); } catch {}
    };
    if (frame.dataset.visualDesignBound !== '1') {
      frame.dataset.visualDesignBound = '1';
      frame.addEventListener('load', applyFrame);
    }
    applyFrame();
  });
}

export function PublishedVisualDesign({ overrides }: { overrides: Record<string, VisualOverride> }) {
  useEffect(() => {
    const apply = () => applyToDocument(document, overrides);
    // Não alterar texto/estilos/ids durante a hidratação inicial. O CSS
    // crítico continua renderizado pelo servidor; os overrides de DOM só
    // entram depois de dois frames completos no cliente.
    let observer: MutationObserver | null = null;
    let frame2 = 0;
    const frame1 = requestAnimationFrame(() => {
      frame2 = requestAnimationFrame(() => {
        apply();
        observer = new MutationObserver(apply);
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['id'] });
      });
    });
    const media = window.matchMedia('(max-width: 520px)');
    media.addEventListener('change', apply);
    /*
      A prévia administrativa muda a largura do iframe depois que o documento
      já hidratou. O ResizeObserver garante que a variante móvel seja
      reaplicada mesmo quando o navegador não entrega o evento de media query
      a tempo.
    */
    const resizeObserver = new ResizeObserver(apply);
    const resizeStart = window.setTimeout(() => resizeObserver.observe(document.documentElement), 120);
    const firstLayoutRetry = window.setTimeout(apply, 160);
    return () => {
      cancelAnimationFrame(frame1);
      if (frame2) cancelAnimationFrame(frame2);
      observer?.disconnect();
      resizeObserver.disconnect();
      window.clearTimeout(resizeStart);
      media.removeEventListener('change', apply);
      window.clearTimeout(firstLayoutRetry);
    };
  }, [overrides]);

  return null;
}
