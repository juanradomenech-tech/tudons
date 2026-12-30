import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/es';
const L = [['hoy', '.hoy-b'], ['sueno', '.sueno-b'], ['pico', '.pico'], ['carga', '.carga-s'], ['forma', '.curva'], ['anios', '.anios'], ['potencia', '.poten']] as const;
type K = (typeof L)[number][0];
/** Atajos a los bloques de la portada. Solo salen los que hay, porque dependen de los datos de cada persona. */
export function Indice() {
  const nav = useRef<HTMLElement>(null), [hay, setHay] = useState<K[]>([]), [act, setAct] = useState<K>('hoy');
  useEffect(() => {
    const main = document.querySelector('main')!, raiz = document.documentElement; let pide = 0;
    // El vidrio de la cabecera crece los últimos 40 px, según se acercan los atajos.
    const pega = () => { const r = nav.current?.getBoundingClientRect(), b = document.querySelector('.barra')?.getBoundingClientRect(), x = r && b ? Math.min(1, 1 - (r.top - b.bottom) / 40) : 0; raiz.toggleAttribute('data-pegado', x > 0); if (x > 0) raiz.style.setProperty('--fila', `${Math.round(r!.height * x)}px`); else raiz.style.removeProperty('--fila'); };
    const mira = () => { pide = 0; pega(); const l = L.filter(([, s]) => main.querySelector(s)); setHay((v) => (v.join() === l.map(([k]) => k).join() ? v : l.map(([k]) => k)));
      const alto = (nav.current?.getBoundingClientRect().bottom ?? 60) + 40, fondo = innerHeight + scrollY >= document.documentElement.scrollHeight - 4, a = fondo ? l[l.length - 1] : [...l].reverse().find(([, s]) => main.querySelector(s)!.getBoundingClientRect().top <= alto) ?? l[0]; if (a) setAct(a[0]); };
    const luego = () => { pide ||= requestAnimationFrame(mira); }, o = new MutationObserver(luego); o.observe(main, { childList: true, subtree: true }); addEventListener('scroll', luego, { passive: true }); addEventListener('resize', luego); mira();
    return () => { raiz.removeAttribute('data-pegado'); raiz.style.removeProperty('--fila'); o.disconnect(); cancelAnimationFrame(pide); removeEventListener('scroll', luego); removeEventListener('resize', luego); };
  }, []);
  // El atajo activo se deja a la vista sin mover la página.
  useEffect(() => { const n = nav.current, b = n?.querySelector<HTMLElement>('[aria-current]'); if (n && b) n.scrollTo({ left: b.offsetLeft - n.clientWidth / 2 + b.offsetWidth / 2 }); }, [act, hay]);
  // Lejos se salta de golpe: recorrer toda la página marea y tarda.
  const ir = (s: string) => { const e = document.querySelector(`main ${s}`); if (e) e.scrollIntoView({ behavior: Math.abs(e.getBoundingClientRect().top) > innerHeight * 2 || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  if (hay.length < 3) return null;
  return <nav className="indice" ref={nav} aria-label={t.indice.titulo}>{L.filter(([k]) => hay.includes(k)).map(([k, s]) => <button key={k} aria-current={act === k ? 'true' : undefined} onClick={() => ir(s)}>{t.indice[k]}</button>)}</nav>;
}
