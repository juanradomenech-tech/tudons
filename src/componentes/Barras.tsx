import { useState } from 'react';
import { t } from '../i18n/es';
import { useAncho } from './Perfil';
export interface BarraG { id: string | number; v: number; corta: string; larga: string; alPulsar?: () => void }
/** Ancho aproximado de una cifra en Barlow Condensed 700. */
const ancho = (s: string) => s.length * 7.6 + 4;
/** Barras que caben siempre: la cifra se enseña entera, redondeada o nada según el hueco. Sin acción propia, al tocar una barra se lee su valor. */
export function Barras({ l, titulo, cifra, breve }: { l: BarraG[]; titulo: string; cifra: (v: number) => string; breve: (v: number) => string }) {
  const [ref, w] = useAncho(), [toca, setToca] = useState<string | number | null>(null), n = l.length, hueco = n > 20 ? 2 : n > 8 ? 4 : 8, sitio = w / Math.max(1, n), tope = Math.max(1, ...l.map((x) => x.v)), sel = l.find((x) => x.id === toca);
  const cabe = (f: (v: number) => string) => l.every((x) => !x.v || ancho(f(x.v)) <= sitio), tx = cabe(cifra) ? cifra : cabe(breve) ? breve : null;
  const cada = l.some((x) => !x.corta) ? 1 : Math.max(1, Math.ceil(Math.max(...l.map((x) => x.corta.length * 6.6 + 4)) / Math.max(1, sitio)));
  return <div className="barras-g"><p className="b-tit" aria-live="polite">{sel ? <><b>{cifra(sel.v)}</b> {sel.larga}</> : titulo}{!sel && w > 0 && !tx && <small> {t.barras}</small>}</p><div ref={ref}>{w > 0 && <ol style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, columnGap: hueco }}>{l.map((x, i) => { const et = `${x.larga}: ${cifra(x.v)}`;
    return <li key={x.id}><button type="button" aria-label={et} title={et} aria-pressed={x.alPulsar ? undefined : toca === x.id} onClick={() => (x.alPulsar ? x.alPulsar() : setToca(toca === x.id ? null : x.id))}><b>{x.v && tx ? tx(x.v) : ''}</b><span><i style={{ height: x.v ? `max(3px, ${(x.v / tope) * 100}%)` : 0 }} /></span><small className={i === 0 ? 'pri' : i === n - 1 ? 'ult' : ''}>{(n - 1 - i) % cada === 0 || cada === 1 ? x.corta : ''}</small></button></li>; })}</ol>}</div></div>;
}
