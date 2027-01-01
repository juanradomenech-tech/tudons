import { useState, type PointerEvent } from 'react';
import { t } from '../i18n/es';
import { equilibrio, trasElFuerte, type DiaEq } from '../lib/equilibrio';
import { ent, hoyIso, km1 } from '../lib/formato';
import type { DatosWhoop } from '../lib/whoop';
import { useAncho } from './Perfil';
const T = t.equilibrio, f = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`)), mayus = (s: string) => s[0].toUpperCase() + s.slice(1);
/** Recuperación hacia arriba y esfuerzo hacia abajo, desde la misma línea: cada mitad con su escala, sin dos ejes que se confundan. */
export function Equilibrio({ w }: { w: DatosWhoop }) {
  const hoy = hoyIso(), [ref, ancho] = useAncho(), n = ancho > 700 ? 14 : 7, l = equilibrio(w, hoy, n), [sel, setSel] = useState<string | null>(null), [sobre, setSobre] = useState<string | null>(null);
  if (!equilibrio(w, hoy, 14).some((x) => x.rec !== undefined || x.esf !== undefined)) return null;
  const x = l.find((d) => d.dia === (sobre ?? sel)) ?? l[l.length - 1], z = trasElFuerte(l), cual = (e: PointerEvent<HTMLElement>) => { const q = e.currentTarget.getBoundingClientRect(); return l[Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - q.left) / q.width) * n)))].dia; };
  const mueve = (e: PointerEvent<HTMLElement>) => { if (e.pointerType === 'mouse' && e.type !== 'pointerdown') setSobre(cual(e)); else if (e.buttons || e.type === 'pointerdown') setSel(cual(e)); };
  const dice = (d: DiaEq) => (d.rec === undefined && d.esf === undefined ? T.sinDato : [d.rec !== undefined && T.rec(ent(d.rec)), d.esf !== undefined && (d.va ? T.va : T.esf)(km1(d.esf))].filter(Boolean).join(', '));
  return <section className="eq"><h2>{T.titulo}</h2><p className="eq-r" aria-live="polite"><b>{x.dia === hoy ? T.hoy : mayus(f(x.dia, { weekday: 'long', day: 'numeric' }))}</b>: {dice(x)}.</p>
    <div className="eq-l" aria-hidden="true"><span data-k="rec">{T.nRec}</span></div>
    <div ref={ref}><ol className="eq-g" onPointerDown={mueve} onPointerMove={mueve} onPointerLeave={() => setSobre(null)}>{l.map((d) => <li key={d.dia}><button type="button" aria-pressed={d === x} aria-label={`${f(d.dia, { weekday: 'long', day: 'numeric', month: 'long' })}: ${dice(d)}`} onClick={() => setSel(d.dia)}>
      <span className="eq-a">{d.rec !== undefined && <><b>{ent(d.rec)}</b><i style={{ height: `${d.rec * 0.76}%` }} /></>}</span><span className="eq-b">{d.esf !== undefined && <><i data-va={d.va || undefined} style={{ height: `${(d.esf / 21) * 76}%` }} /><b>{km1(d.esf)}</b></>}</span>
      <small>{f(d.dia, { weekday: 'short' }).slice(0, 3)}<em>{f(d.dia, { day: 'numeric' })}</em></small></button></li>)}</ol></div>
    <div className="eq-l" aria-hidden="true"><span data-k="esf">{T.nEsf}</span></div>
    {z && <p className="eq-z">{T.tras(f(z.dia, { weekday: 'long', day: 'numeric' }), km1(z.esf), ent(z.rec), ent(z.otras), Math.round(z.rec) - Math.round(z.otras))}</p>}<p className="ayuda">{T.nota}</p></section>;
}
