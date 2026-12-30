'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect } from 'react';

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;

/* Faixa diagonal (o traço do logótipo) que cobre o ecrã enquanto a página seguinte abre. */
function wipe(go: () => void) {
  const from = location.pathname;
  const band = document.createElement('div');
  band.className = 'vn-pas';
  document.body.append(band);
  const at = (x: number) => `translateX(${x}%) skewX(-20deg)`;
  const options = { duration: 480, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' as const };
  const leave = () => { band.animate({ transform: [at(0), at(112)] }, options).finished.then(() => band.remove(), () => band.remove()); };
  band.animate({ transform: [at(-112), at(0)] }, options).finished.then(() => {
    go();
    const start = performance.now();
    const wait = () => { if (location.pathname !== from || performance.now() - start > 4000) setTimeout(leave, 60); else requestAnimationFrame(wait); };
    wait();
  });
}

/* Animações de todas as páginas. Sem JavaScript, ou com movimento reduzido, tudo aparece normalmente. */
export function Effects() {
  const router = useRouter();

  useLayoutEffect(() => {
    const html = document.documentElement;
    html.classList.add('vn-js');
    html.dataset.vnOk = '1';
    return () => { html.classList.remove('vn-js', 'vn-pronto', 'vn-topo'); };
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    const root = document.querySelector<HTMLElement>('.vn')!;
    const all = <T extends HTMLElement>(selector: string) => [...root.querySelectorAll<T>(selector)];
    const abort = new AbortController();
    const on = { signal: abort.signal };

    const seen = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      seen.unobserve(entry.target);
    }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    const reveal = () => all('.vn-rv:not(.in),.vn-ti:not(.in),.vn-cor:not(.in),.vn-rod:not(.in),.vn-legal .texto>*:not(.in)').forEach(element => seen.observe(element));
    reveal();
    // Também o que entra depois, como as fotos ao mudar o filtro da galeria.
    const added = new MutationObserver(reveal);
    added.observe(root, { childList: true, subtree: true });

    const cover = root.querySelector<HTMLElement>('.vn-capa');
    const opening = cover || root.querySelector<HTMLElement>('.vn-abre');
    const ink = root.querySelector<HTMLElement>('.vn-tinta');
    const mark = root.querySelector<HTMLElement>('.vn-marca');
    const parallax = all('[data-par]');
    const move = !calm();
    let frame = 0;
    const paint = () => {
      frame = 0;
      const y = scrollY, h = innerHeight;
      // O botão flutuante do WhatsApp sai de cena na capa e no fim da página, onde taparia o nome (o rodapé já tem o link).
      html.classList.toggle('vn-topo', (cover && y < h * .6) || y + h > html.scrollHeight - 90);
      if (mark && y + h > html.scrollHeight - mark.offsetHeight * .7) mark.classList.add('in');
      if (!move) return;
      if (opening && y < h * 1.1) opening.style.setProperty('--p', (y / h).toFixed(4));
      if (ink) {
        const box = ink.getBoundingClientRect(), words = ink.children, n = words.length;
        const progress = (h * .88 - box.top) / (box.height + h * .38);
        for (let i = 0; i < n; i += 1) (words[i] as HTMLElement).style.opacity = String(Math.min(1, Math.max(.16, (progress * n - i) / 3 + .16)));
      }
      parallax.forEach(element => {
        const box = element.parentElement!.getBoundingClientRect();
        if (box.bottom > -100 && box.top < h + 100) element.style.transform = `translateY(${((box.top + box.height / 2 - h / 2) / h * -Number(element.dataset.par)).toFixed(2)}%)`;
      });
    };
    const ask = () => { frame ||= requestAnimationFrame(paint); };
    addEventListener('scroll', ask, { passive: true, ...on });
    addEventListener('resize', ask, on);
    paint();
    const ready = requestAnimationFrame(() => html.classList.add('vn-pronto'));

    // Anel de luz no ponto do toque.
    root.addEventListener('pointerdown', event => {
      const target = (event.target as Element).closest<HTMLElement>('.vn-bt,.vn-toque,.btn,.vn-redondo,.public-gallery-arrow,.public-gallery-lightbox-top>button');
      if (!target || calm()) return;
      const box = target.getBoundingClientRect(), ring = document.createElement('span');
      ring.className = 'vn-onda';
      ring.style.left = `${event.clientX - box.left}px`;
      ring.style.top = `${event.clientY - box.top}px`;
      ring.onanimationend = () => ring.remove();
      target.append(ring);
    }, on);

    // Passagem entre páginas. Só ligações internas, com clique simples; na prévia do Admin fica como está.
    let leaving = false;
    window.addEventListener('click', event => {
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
      const reload = html.dataset.vnRecarregar === '1';
      if (!link || !root.contains(link) || (calm() && !reload) || html.dataset.designPreviewActive === '1' || window !== window.top) return;
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target === '_blank') return;
      if (link.origin !== location.origin || link.pathname === location.pathname) return;
      event.preventDefault();
      if (leaving) return;
      leaving = true;
      const href = link.pathname + link.search + link.hash;
      if (!reload) router.prefetch(href);
      const go = () => { if (reload) location.assign(href); else router.push(href); };
      if (calm()) go(); else wipe(go);
      setTimeout(() => { leaving = false; }, 5000);
    }, { capture: true, ...on });

    return () => { abort.abort(); added.disconnect(); seen.disconnect(); cancelAnimationFrame(frame); cancelAnimationFrame(ready); };
  }, [router]);

  return null;
}
