import { useId, useRef, useState } from 'react';
import { t } from '../i18n/es';
/** Un «?» junto a un nombre. Se explica al pasar por encima, con el teclado o al tocarlo, y se cierra al salir. */
export function Duda({ de, children }: { de: string; children: string }) {
  const id = useId(), r = useRef<HTMLSpanElement>(null), raton = useRef(false), [ve, setVe] = useState(false), [dx, setDx] = useState(0);
  const abre = () => { const x = r.current!.getBoundingClientRect().left, an = Math.min(300, innerWidth - 32); setDx(Math.min(0, innerWidth - 16 - an - x)); setVe(true); };
  return <span className="duda" ref={r} onPointerEnter={(e) => { raton.current = e.pointerType === 'mouse'; if (raton.current) abre(); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setVe(false); }}>
    <button type="button" aria-label={t.comun.queEs(de)} aria-expanded={ve} aria-describedby={ve ? id : undefined} onClick={() => (ve && !raton.current ? setVe(false) : abre())} onBlur={() => setVe(false)} onKeyDown={(e) => { raton.current = false; if (e.key === 'Escape') setVe(false); }}>?</button>
    {ve && <span role="tooltip" id={id} className="duda-t" style={{ left: dx }}>{children}</span>}</span>;
}
/** El «?» de una palabra del glosario. */
export const Que = ({ k }: { k: string }) => <Duda de={t.que[k][0]}>{t.que[k][1]}</Duda>;
