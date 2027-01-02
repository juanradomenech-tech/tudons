import { useState, type PointerEvent } from 'react';
import { t } from '../i18n/es';
import { useSesion } from '../lib/sesion';
import { ent, fechaCorta } from '../lib/formato';
import { CORTES, medidas, tramo, type Toma } from '../lib/tension';
const T = t.tension, MIN = 40, MAX = 200, y = (v: number) => ((Math.max(MIN, Math.min(MAX, v)) - MIN) / (MAX - MIN)) * 100;
const corto = (d: string, mes: boolean) => new Intl.DateTimeFormat(t.local, { day: 'numeric', ...(mes ? { month: 'short' } : {}), timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`));
/** Un hueco por día (o por semana): cada barra va de la baja a la alta. Los días sin apuntar quedan vacíos. El dedo salta a la lectura más cercana. */
export function TensionDias({ l, semanas, titulo }: { l: { dia: string; x?: Toma }[]; semanas?: boolean; titulo: string }) {
  const valora = !!useSesion().plan.siempre, cada = Math.max(1, Math.round(l.length / 4.3)), con = l.flatMap((d, k) => (d.x ? [k] : [])), [sel, setSel] = useState<string | null>(null), [sobre, setSobre] = useState<string | null>(null);
  if (!con.length) return null;
  const i = con.find((k) => l[k].dia === (sobre ?? sel)) ?? con[con.length - 1], x = l[i].x!;
  const mueve = (e: PointerEvent<HTMLElement>) => { const raton = e.pointerType === 'mouse'; if (!raton && !e.buttons) return; const q = e.currentTarget.getBoundingClientRect(), k = ((e.clientX - q.left) / q.width) * l.length - 0.5, c = l[con.reduce((a, b) => (Math.abs(b - k) < Math.abs(a - k) ? b : a))].dia; if (raton && e.type !== 'pointerdown') setSobre(c); else setSel(c); };
  return <section className="ten-d"><h3>{titulo}</h3><p className="ten-l" aria-live="polite"><b>{ent(x.s)}/{ent(x.d)}</b><span>{valora && T.que[tramo(x)][0]}<small>{semanas ? T.semana(corto(x.dia, true)) : `${fechaCorta(x.dia)}, ${T.con(T.de[x.de], medidas(x).length)}`}</small></span></p>
    <div className="ten-c"><div className="ten-e" aria-hidden="true">{(valora ? [200, 160, 120, 70, 40] : [200, 160, 120, 80, 40]).map((v) => <span key={v} style={{ bottom: `${y(v)}%` }}>{v}</span>)}</div>
      <ol onPointerDown={mueve} onPointerMove={mueve} onPointerLeave={() => setSobre(null)}>{valora && ([['s', 120], ['d', 70]] as const).map(([k]) => <li key={k} className="ten-r" aria-hidden="true" style={{ bottom: `${y(CORTES[k].elevada)}%` }} />)}{l.map((d, k) => <li key={d.dia}>{d.x && <button type="button" data-k={valora ? tramo(d.x) : 'sin'} aria-pressed={k === i} aria-label={`${fechaCorta(d.dia)}: ${d.x.s}/${d.x.d}${valora ? `. ${T.que[tramo(d.x)][0]}` : ''}`} onClick={() => setSel(d.dia)} style={{ bottom: `${y(d.x.d)}%`, height: `${y(d.x.s) - y(d.x.d)}%` }} />}</li>)}</ol>
      <div className="ten-f" aria-hidden="true">{l.map((d, k) => ((l.length - 1 - k) % cada === 0 && Math.abs(k - i) > l.length / 9) || k === i ? <span key={d.dia} className={k === i ? 'es' : undefined} data-b={k === 0 || k < l.length / 15 ? 'i' : k === l.length - 1 || k >= l.length - l.length / 15 ? 'd' : undefined} style={{ left: `${((k + 0.5) / l.length) * 100}%` }}>{corto(d.dia, true)}</span> : null)}</div></div>
    <p className="ayuda">{valora ? (semanas ? T.semAyuda : T.diasAyuda) : semanas ? T.semNeutra : T.diasNeutra}</p></section>;
}
