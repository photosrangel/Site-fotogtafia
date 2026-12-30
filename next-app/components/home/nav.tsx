'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const LINKS = [['/', 'Início'], ['/galeria', 'Galeria'], ['/sobre', 'Sobre'], ['/contato', 'Contato'], ['/area-cliente', 'Área do Cliente']];

export function Nav({ active, siteName }: { active: string; siteName?: string | null }) {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [top, setTop] = useState(true);
  const brand = String(siteName || 'Rangel Santos').replace(/\s*(?:—|-)\s*Fotografia\s*$/i, '').trim();

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const now = window.scrollY;
      setTop(now < window.innerHeight * .6);
      if (Math.abs(now - last) < 6) return;
      setHidden(now > last && now > window.innerHeight * .5);
      last = now;
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('keydown', onKey); };
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  return <header className={`vn-nav${top ? ' topo' : ''}${open ? ' ab' : ''}${hidden && !open ? ' some' : ''}`} onFocus={() => setHidden(false)}>
    <Link href="/" className="vn-logo" id="nav-logo-preview" aria-label={`${brand} Fotografia, início`}><i aria-hidden="true"/><span>{brand}</span></Link>
    <button className="vn-men" type="button" aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} onClick={() => setOpen(value => !value)}/>
    <nav aria-label="Principal">
      {LINKS.map(([href, label], index) => <Link key={href} id={`nav-link-${index}`} href={href} prefetch={false} className={href === '/area-cliente' ? 'vn-cta' : undefined} aria-current={active === href ? 'page' : undefined} onClick={() => setOpen(false)}>{label}</Link>)}
      <Link href="/contato" prefetch={false} className="vn-bt ch" onClick={() => setOpen(false)}>Agendar sessão</Link>
    </nav>
  </header>;
}
