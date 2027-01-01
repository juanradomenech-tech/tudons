import { useState, type PointerEvent } from 'react';
import { t } from '../i18n/es';
import { ent, fechaCorta, hoyIso } from '../lib/formato';
import { CORTES, diasTension, tramo, type Toma } from '../lib/tension';
const T = t.tension, MIN = 40, MAX = 200, y = (v: number) => ((Math.max(MIN, Math.min(MAX, v)) - MIN) / (MAX - MIN)) * 100;
const corto = (d: string, mes: boolean) => new Intl.DateTimeFormat(t.local, { day: 'numeric', ...(mes ? { month: 'short' } : {}), timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`));
/** Los últimos 30 días: cada barra va de la baja a la alta. Los días sin apuntar quedan vacíos. El dedo salta a la lectura más cercana. */
export function TensionDias({ tomas }: { tomas: Toma[] }) {
  const l = diasTension(tomas, hoyIso(), 30), con = l.flatMap((d, k) => (d.x ? [k] : [])), [sel, setSel] = useState<string | null>(null), [sobre, setSobre] = useState<string | null>(null);
  if (!con.length) return null;
  const i = con.find((k) => l[k].dia === (sobre ?? sel)) ?? con[con.length - 1], x = l[i].x!;
  const mueve = (e: PointerEvent<HTMLElement>) => { const raton = e.pointerType === 'mouse'; if (!raton && !e.buttons) return; const q = e.currentTarget.getBoundingClientRect(), k = ((e.clientX - q.left) / q.width) * l.length - 0.5, c = l[con.reduce((a, b) => (Math.abs(b - k) < Math.abs(a - k) ? b : a))].dia; if (raton && e.type !== 'pointerdown') setSobre(c); else setSel(c); };
  return <section className="ten-d"><h3>{T.dias}</h3><p className="ten-l" aria-live="polite"><b>{ent(x.s)}/{ent(x.d)}</b><span>{T.que[tramo(x)][0]}<small>{fechaCorta(x.dia)}, {T.de[x.de]}</small></span></p>
    <div className="ten-c"><div className="ten-e" aria-hidden="true">{[200, 160, 120, 70, 40].map((v) => <span key={v} style={{ bottom: `${y(v)}%` }}>{v}</span>)}</div>
      <ol onPointerDown={mueve} onPointerMove={mueve} onPointerLeave={() => setSobre(null)}>{([['s', 120], ['d', 70]] as const).map(([k]) => <li key={k} className="ten-r" aria-hidden="true" style={{ bottom: `${y(CORTES[k].elevada)}%` }} />)}{l.map((d, k) => <li key={d.dia}>{d.x && <button type="button" data-k={tramo(d.x)} aria-pressed={k === i} aria-label={`${fechaCorta(d.dia)}: ${d.x.s}/${d.x.d}. ${T.que[tramo(d.x)][0]}`} onClick={() => setSel(d.dia)} style={{ bottom: `${y(d.x.d)}%`, height: `${y(d.x.s) - y(d.x.d)}%` }} />}</li>)}</ol>
      <div className="ten-f" aria-hidden="true">{l.map((d, k) => ((l.length - 1 - k) % 7 === 0 && Math.abs(k - i) > 3) || k === i ? <span key={d.dia} className={k === i ? 'es' : undefined} data-b={k < 2 ? 'i' : k > l.length - 3 ? 'd' : undefined} style={{ left: `${((k + 0.5) / l.length) * 100}%` }}>{corto(d.dia, true)}</span> : null)}</div></div>
    <p className="ayuda">{T.diasAyuda}</p></section>;
}
