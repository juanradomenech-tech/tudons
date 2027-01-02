import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';
/** Al abrir una página, arriba del todo; al volver atrás, donde se estaba. Los datos llegan después, así que al volver se espera a que la página sea lo bastante alta. */
export function Arriba() {
  const { key, pathname } = useLocation(), tipo = useNavigationType(), alturas = useRef(new Map<string, number>()), va = useRef(key), antes = useRef(pathname), vuelve = useRef(false);
  useEffect(() => { history.scrollRestoration = 'manual'; const f = () => { if (!vuelve.current) alturas.current.set(va.current, scrollY); }; addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  useLayoutEffect(() => {
    va.current = key; if (antes.current === pathname) return; antes.current = pathname; const y = tipo === 'POP' && key !== 'default' ? alturas.current.get(key) ?? 0 : 0, pon = () => scrollTo({ top: y, behavior: 'instant' }); vuelve.current = true; pon();
    // Hasta que llega a su sitio, como mucho segundo y medio; si la persona mueve la página, manda ella.
    const t0 = performance.now(); let k = 0; const acaba = () => { cancelAnimationFrame(k); vuelve.current = false; for (const s of ['touchstart', 'wheel', 'keydown'] as const) removeEventListener(s, acaba); }, sigue = () => { if (Math.abs(scrollY - y) > 1) pon(); if (performance.now() - t0 > (y ? 1500 : 150)) acaba(); else k = requestAnimationFrame(sigue); };
    for (const s of ['touchstart', 'wheel', 'keydown'] as const) addEventListener(s, acaba, { passive: true }); k = requestAnimationFrame(sigue); return acaba;
  }, [key, pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
