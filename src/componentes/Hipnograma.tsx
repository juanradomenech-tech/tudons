import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { FASES, type Fase, type Noche } from '@tudons/core';
import { t } from '../i18n/es';
import { horaLocal } from '../lib/formato';
const T = t.cuerpo, h = (min: number) => T.durF(Math.round(min));

/** Lo que duró cada fase, con el color y el orden del gráfico. */
export function Fases({ min, barras, dor }: { min: Partial<Record<Fase, number>>; barras?: boolean; dor?: number }) {
  const tope = Math.max(1, dor ?? 0, ...FASES.map((f) => min[f] ?? 0));
  return <ul className={`fases${barras ? ' con-barra' : ''}`}>{dor !== undefined && <li data-f="lig"><span>{T.dormido}</span><b>{h(dor)}</b><i style={{ ['--v' as string]: `${(dor / tope) * 100}%` }} /></li>}{FASES.map((f) => min[f] === undefined ? null : <li key={f} data-f={f}><span>{T.fase[f]}</span><b>{h(min[f]!)}</b>{barras && <i style={{ ['--v' as string]: `${(min[f]! / tope) * 100}%` }} />}</li>)}</ul>;
}

/** La noche en el tiempo: una fila por fase, de despierto a profundo. Se toca para ver cada tramo. */
export function Hipnograma({ n }: { n: Noche }) {
  const [i, setI] = useState<number | null>(null), tot = n.fin - n.ini, x = (ms: number) => ((ms - n.ini) / tot) * 100, L = n.tramos, s = i === null ? null : L[i];
  const toca = (e: PointerEvent<HTMLDivElement>) => { const c = e.currentTarget.getBoundingClientRect(), ms = n.ini + Math.min(1, Math.max(0, (e.clientX - c.left) / c.width)) * tot; let k = 0; L.forEach((q, j) => { if (q.ini <= ms) k = j; }); setI(k); };
  const tecla = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); setI((k) => Math.min(L.length - 1, Math.max(0, k === null ? 0 : k + d))); } };
  const horas: number[] = [], paso = tot > 5 * 36e5 ? 2 : 1, d = new Date(n.ini); d.setMinutes(0, 0, 0); for (let m = d.getTime() + 36e5; m < n.fin; m += 36e5) if (new Date(m).getHours() % paso === 0) horas.push(m);
  const leido = s ? T.tramo(T.fase[s.fase], horaLocal(s.ini / 1000), horaLocal(s.fin / 1000), h(Math.max(1, (s.fin - s.ini) / 6e4))) : T.toca;
  return <figure className="hipno">
    <div className="hip-caja" role="slider" tabIndex={0} aria-label={T.hipno} aria-valuemin={0} aria-valuemax={L.length - 1} aria-valuenow={i ?? 0} aria-valuetext={leido} onPointerDown={toca} onPointerMove={toca} onKeyDown={tecla}>
      {FASES.map((f, k) => <span key={f} className="hip-fila" style={{ top: `${k * 25}%` }} />)}
      {horas.map((m) => <span key={m} className="hip-hora" style={{ left: `${x(m)}%` }} />)}
      {L.map((q, k) => { const p = L[k - 1]; if (!p || p.fase === q.fase || q.ini - p.fin > 6e4) return null; const a = FASES.indexOf(p.fase), b = FASES.indexOf(q.fase), [u, v] = a < b ? [p.fase, q.fase] : [q.fase, p.fase]; return <span key={`u${k}`} className="hip-une" style={{ left: `${x(q.ini)}%`, top: `${Math.min(a, b) * 25 + 12.5}%`, height: `${Math.abs(a - b) * 25}%`, background: `linear-gradient(var(--f-${u}), var(--f-${v}))` }} />; })}
      {L.map((q, k) => <i key={k} data-f={q.fase} className={i === k ? 'sel' : ''} style={{ left: `${x(q.ini)}%`, width: `${((q.fin - q.ini) / tot) * 100}%`, top: `${FASES.indexOf(q.fase) * 25}%` }} />)}
    </div>
    <div className="hip-eje" aria-hidden="true">{horas.map((m) => <small key={m} style={{ left: `${x(m)}%` }}>{horaLocal(m / 1000)}</small>)}</div>
    <figcaption aria-live="polite">{leido}</figcaption>
  </figure>;
}
