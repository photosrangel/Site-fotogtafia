'use client';

import { useEffect, useState } from 'react';

export type Slide = { url: string; focus_x?: number; focus_y?: number };

/* Modo "slideshow" do Admin: as fotografias passam por trás do título, no lugar da figura recortada. */
export function Slides({ slides, interval, transition }: { slides: Slide[]; interval: number; transition: number }) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (slides.length < 2) return;
    const timer = setInterval(() => setCurrent(value => (value + 1) % slides.length), Math.max(2000, interval * 1000));
    return () => clearInterval(timer);
  }, [slides.length, interval]);
  return <div className={`hero-slideshow${slides.length ? ' is-active is-ready' : ''}`} style={{ '--vn-troca': `${transition}s` } as React.CSSProperties} aria-hidden="true">
    {slides.map((slide, index) => <div key={slide.url} className={`hero-slide${index === current ? ' is-visible' : ''}`} style={{ backgroundImage: `url('${slide.url}')`, backgroundPosition: `${slide.focus_x ?? 50}% ${slide.focus_y ?? 50}%` }}/>)}
  </div>;
}
