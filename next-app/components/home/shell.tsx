import type { ReactNode } from 'react';
import '@/app/inicio.css';
import { Effects } from '@/components/home/effects';
import { Footer } from '@/components/home/footer';
import { Nav } from '@/components/home/nav';

/* Só esconde o que vai ser animado se o JavaScript arrancar; ao fim de 5 s sem ele, mostra tudo. */
const START = "(function(d){d.classList.add('vn-js');setTimeout(function(){if(!d.dataset.vnOk)d.classList.remove('vn-js')},5000)})(document.documentElement)";

/* Moldura comum das páginas com o visual novo: menu, animações e rodapé. */
export function Shell({ active, siteName, css, className = '', children }: { active: string; siteName?: string | null; css?: string; className?: string; children: ReactNode }) {
  return <div className={`native-page vn ${className}`.trim()}>
    <script dangerouslySetInnerHTML={{ __html: START }}/>
    {css ? <style dangerouslySetInnerHTML={{ __html: css }}/> : null}
    <meta name="darkreader-lock"/>
    <Effects/>
    <Nav active={active} siteName={siteName}/>
    {children}
    <Footer/>
  </div>;
}
