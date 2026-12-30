'use client';

import {useEffect, useLayoutEffect, useState} from 'react';
import {photoSrcSet} from '@/lib/site-photo';

type LegacyPayload = {
  markup: string;
  moduleCode: string;
};

const CLIENT_COVER_CACHE = 'photosrangel:client-cover:v1';

/* photo: fotografia da entrada, usada enquanto não houver uma escolhida no Admin. */
export function NativeClientArea({ photo }: { photo?: string }) {
  const [payload, setPayload] = useState<LegacyPayload | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/legacy/area-cliente.html', {cache: 'no-store'})
      .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.text();
      })
      .then(source => {
        if (cancelled) return;
        const documentSource = new DOMParser().parseFromString(source, 'text/html');
        const moduleScript = documentSource.querySelector<HTMLScriptElement>('body script[type="module"]');
        documentSource.querySelectorAll('body script').forEach(script => script.remove());
        if (photo) {
          const image = documentSource.createElement('img');
          image.className = 'client-access-photo';
          image.alt = '';
          image.src = photo;
          const srcSet = photoSrcSet(photo);
          if (srcSet) { image.srcset = srcSet; image.sizes = '(max-width: 900px) and (orientation: portrait), (max-width: 600px) 100vw, 52vw'; }
          documentSource.querySelector('.client-access-visual')?.prepend(image);
        }
        setPayload({
          markup: documentSource.body.innerHTML,
          moduleCode: (moduleScript?.textContent || '').replace("from './js/supabase-config.js'", "from '/legacy/js/supabase-config.js'")
        });
      })
      .catch(error => {
        console.error('[area-cliente] Não foi possível preparar a página nativa:', error);
        if (!cancelled) setLoadError(true);
      });
    return () => { cancelled = true; };
  }, [photo]);

  useLayoutEffect(() => {
    if (!payload) return;
    document.body.classList.add('client-area-premium');
    // Sair daqui recarrega a página: assim nada da sessão da cliente fica na memória do site.
    document.documentElement.dataset.vnRecarregar = '1';
    const photoElement = document.querySelector<HTMLImageElement>('.client-access-photo');
    if (photoElement) photoElement.onerror = () => { photoElement.onerror = null; photoElement.removeAttribute('srcset'); };
    try {
      const cached = JSON.parse(localStorage.getItem(CLIENT_COVER_CACHE) || '{}');
      const visual = document.querySelector<HTMLElement>('.client-access-visual');
      const url = typeof cached.client_access_image === 'string' ? cached.client_access_image.trim() : '';
      if (visual && url) {
        const clamp = (value: unknown, fallback: number) => {
          const number = Number(value);
          return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : fallback;
        };
        visual.style.setProperty('background-image', `linear-gradient(180deg,rgba(0,0,0,.08),rgba(0,0,0,.34)),url("${url.replace(/"/g, '%22')}")`, 'important');
        visual.style.setProperty('background-position', `${clamp(cached.client_focus_x, 50)}% ${clamp(cached.client_focus_y, 50)}%`, 'important');
      }
    } catch {
      // O desenho publicado será aplicado logo abaixo pelo carregador normal.
    }
    return () => { document.body.classList.remove('client-area-premium'); delete document.documentElement.dataset.vnRecarregar; };
  }, [payload]);

  useEffect(() => {
    if (!payload?.moduleCode) return;
    const moduleScript = document.createElement('script');
    moduleScript.type = 'module';
    moduleScript.dataset.nativeClientArea = 'module';
    moduleScript.textContent = payload.moduleCode;
    document.body.appendChild(moduleScript);

    const sharedScript = document.createElement('script');
    sharedScript.src = '/legacy/js/main.js';
    sharedScript.dataset.nativeClientArea = 'shared';
    document.body.appendChild(sharedScript);

    // Ao entrar e ao confirmar a seleção, a nova tela começa pelo topo.
    const content = document.getElementById('conteudo-galeria');
    const screenChange = new MutationObserver(() => { if (content?.childElementCount) window.scrollTo({ top: 0, behavior: 'instant' }); });
    if (content) screenChange.observe(content, { childList: true });

    return () => {
      screenChange.disconnect();
      moduleScript.remove();
      sharedScript.remove();
    };
  }, [payload]);

  if (loadError) {
    return <main className="cli"><div className="cliente-wrap client-gallery-wrap"><p className="msg erro">Não foi possível carregar a Área do Cliente. Atualize a página e tente novamente.</p></div></main>;
  }
  if (!payload) return <main className="cli" aria-busy="true" />;

  return <main className="cli native-client-area-root" dangerouslySetInnerHTML={{__html: payload.markup}} />;
}
