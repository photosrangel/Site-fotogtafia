'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { HOME_BASE } from '@/lib/home-visual';
import { titleLines, titleSizes } from '@/lib/home-title';

function Line({ words, last }: { words: string[]; last?: boolean }) {
  return <span className="vn-linha">{words.map((word, index) => <span key={index}>{last && index === words.length - 1 ? <em>{word}</em> : word}</span>)}</span>;
}

/*
 * O que se vê do título: a primeira linha passa atrás da pessoa e a última à frente.
 * O texto a sério é o h1#hero-title (leitores de ecrã, Google e editor do Admin).
 */
export function TitleLayers({ title }: { title: string }) {
  const [text, setText] = useState(title);
  const [style, setStyle] = useState<CSSProperties>({});

  // Na prévia do Admin o h1 é editado diretamente: as camadas acompanham texto, tamanho e posição.
  useEffect(() => {
    const h1 = document.getElementById('hero-title');
    if (!h1) return;
    const follow = () => {
      if (document.documentElement.dataset.designPreviewActive !== '1') return;
      const copy = h1.cloneNode(true) as HTMLElement;
      copy.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
      const next = (copy.textContent || '').trim();
      setText(next);
      const cover = h1.closest<HTMLElement>('.vn-capa');
      Object.entries(titleSizes(titleLines(next))).forEach(([name, value]) => cover?.style.setProperty(name, value));
      const base = HOME_BASE['hero-title'][window.innerWidth <= 520 ? 'tel' : 'pc'];
      const natural = parseFloat(getComputedStyle(h1.parentElement!).getPropertyValue('font-size'));
      const size = parseFloat(h1.style.fontSize) || natural;
      const [x = 0, y = 0] = h1.style.translate.split(' ').map(value => parseFloat(value) || 0);
      setStyle({ '--esc': (size / natural * 100 / base.size).toFixed(4), translate: `${x}px ${y - base.y}px`, fontWeight: h1.style.fontWeight || undefined, fontStyle: h1.style.fontStyle || undefined, textAlign: (h1.style.textAlign || undefined) as CSSProperties['textAlign'] } as CSSProperties);
    };
    const observer = new MutationObserver(follow);
    observer.observe(h1, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['style'] });
    return () => observer.disconnect();
  }, []);

  const lines = titleLines(text);
  return <>
    <div className="vn-camada vn-tras" style={style} aria-hidden="true">{lines.slice(0, -1).map((words, index) => <Line key={index} words={words}/>)}</div>
    <div className="vn-camada vn-frente" style={style} aria-hidden="true"><Line words={lines[lines.length - 1] || []} last/></div>
  </>;
}
