import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { t } from '../i18n/es';
import { ent, horaLocal } from '../lib/formato';
import type { PulsoNoche as Pulso } from '../lib/salud';
import { Dato } from './Dato';
const T = t.pulsoN;
/** El pulso de la última noche, de dormirse a despertarse. Se toca para leer cada momento. */
export function PulsoNoche({ p }: { p: Pulso }) {
  const [i, setI] = useState<number | null>(null), l = p.trozos.flat(), vs = l.map((q) => q[1]), a = Math.floor((Math.min(...vs) - 3) / 5) * 5, b = Math.ceil((Math.max(...vs) + 3) / 5) * 5, x = (ms: number) => ((ms - p.ini) / (p.fin - p.ini)) * 100, y = (v: number) => ((b - v) / (b - a)) * 100, s = l[i ?? -1] ?? null, m = s ?? p.min;
  const toca = (e: PointerEvent<HTMLDivElement>) => { const c = e.currentTarget.getBoundingClientRect(), ms = p.ini + ((e.clientX - c.left) / c.width) * (p.fin - p.ini); setI(l.reduce((k, q, j) => (Math.abs(q[0] - ms) < Math.abs(l[k][0] - ms) ? j : k), 0)); };
  const tecla = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); setI((k) => Math.min(l.length - 1, Math.max(0, k === null ? 0 : k + d))); } };
  const horas: number[] = [], paso = p.fin - p.ini > 5 * 36e5 ? 2 : 1, h = new Date(p.ini); h.setMinutes(0, 0, 0); for (let q = h.getTime() + 36e5; q < p.fin; q += 36e5) if (new Date(q).getHours() % paso === 0) horas.push(q);
  const leido = s ? T.en(horaLocal(s[0] / 1000), ent(s[1])) : T.toca;
  return <figure className="hipno pulso-n"><h3>{T.titulo}</h3>
    <dl className="datos"><Dato n={T.min(horaLocal(p.min[0] / 1000))} v={ent(p.min[1])} u="lpm" /><Dato n={T.media} v={ent(p.media)} u="lpm" /></dl>
    <div className="hip-caja" role="slider" tabIndex={0} aria-label={T.titulo} aria-valuemin={0} aria-valuemax={l.length - 1} aria-valuenow={i ?? 0} aria-valuetext={leido} onPointerDown={toca} onPointerMove={toca} onPointerLeave={() => setI(null)} onKeyDown={tecla}>
      {horas.map((q) => <span key={q} className="hip-hora" style={{ left: `${x(q)}%` }} />)}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="0" x2="100" y1={y(p.media)} y2={y(p.media)} />{p.trozos.map((q) => <polyline key={q[0][0]} points={q.map(([u, v]) => `${x(u).toFixed(2)},${y(v).toFixed(2)}`).join(' ')} />)}</svg>
      <small className="pn-y" style={{ top: 0 }}>{b}</small><small className="pn-y" style={{ bottom: 0 }}>{a}</small><i className="pn-p" style={{ left: `${x(m[0])}%`, top: `${y(m[1])}%` }} />
    </div>
    <div className="hip-eje" aria-hidden="true">{horas.map((q) => <small key={q} style={{ left: `${x(q)}%` }}>{horaLocal(q / 1000)}</small>)}</div>
    <figcaption aria-live="polite">{leido}</figcaption><p className="ayuda">{T.fuente(p.fuente)}</p>
  </figure>;
}
