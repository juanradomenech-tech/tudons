import { useMemo, type PointerEvent } from 'react';
import { t } from '../i18n/es';
import { diaLocal, fechaCorta } from '../lib/formato';
import { useAncho } from './Perfil';
export interface Punto { t: number; v: number }
const DIA = 864e5, ALTO = 104, SUP = 8, T = t.cuerpo;
/** Una medida por día. A partir de cuatro meses, medias semanales para que se vea la tendencia. */
export function Tendencia({ titulo, unidad, p, desde, hasta, texto, desdeCero, cur, onCur, conFechas, raya, cada = 1, ultima }: { /** Cada cuántos días hay un dato: con más hueco, la línea se corta. */ cada?: number; /** Arriba, el último dato en vez de la media. */ ultima?: boolean; /** Lo habitual: una línea discontinua, y la cifra de arriba mientras no se toca nada. */ raya?: number; titulo: string; unidad: string; p: Punto[]; desde: number; hasta: number; texto: (v: number) => string; desdeCero?: boolean; cur: number | null; onCur: (t: number | null) => void; conFechas?: boolean }) {
  const [ref, w] = useAncho(), semanal = hasta - desde > 120 * DIA;
  const l = useMemo(() => { const q = p.filter((x) => x.t >= desde && x.t <= hasta).sort((a, b) => a.t - b.t); if (!semanal) return q; const m = new Map<number, number[]>(); for (const x of q) { const k = Math.floor((x.t - desde) / (7 * DIA)); m.set(k, [...(m.get(k) ?? []), x.v]); } return [...m].map(([k, v]) => ({ t: desde + (k + 0.5) * 7 * DIA, v: v.reduce((a, b) => a + b, 0) / v.length })); }, [p, desde, hasta, semanal]);
  const enPeriodo = p.filter((x) => x.t >= desde && x.t <= hasta), media = raya ?? enPeriodo.reduce((a, x) => a + x.v, 0) / enPeriodo.length;
  if (!l.length) return null;
  const vs = l.map((x) => x.v), lo = desdeCero ? 0 : Math.min(...vs), hi = Math.max(...vs), plana = texto(hi) === texto(lo), aire = desdeCero ? hi * 0.05 || 1 : plana ? Math.abs(hi) * 0.1 || 1 : (hi - lo) * 0.15, a = desdeCero ? 0 : lo - aire, b = hi + aire;
  const X = (z: number) => ((z - desde) / (hasta - desde)) * w, Y = (z: number) => SUP + (ALTO - SUP) * (1 - (z - a) / (b - a)), hueco = Math.max(semanal ? 21 : 4, cada * 4) * DIA;
  let d = '', area = '', ini = 0; l.forEach((x, i) => { const q = `${X(x.t).toFixed(1)},${Y(x.v).toFixed(1)}`; if (!i || x.t - l[i - 1].t > hueco) { if (i) area += `L${X(l[i - 1].t).toFixed(1)},${ALTO}L${X(l[ini].t).toFixed(1)},${ALTO}Z`; ini = i; d += `M${q}`; area += `M${q}`; } else { d += `L${q}`; area += `L${q}`; } });
  area += `L${X(l[l.length - 1].t).toFixed(1)},${ALTO}L${X(l[ini].t).toFixed(1)},${ALTO}Z`;
  const s = cur === null ? (ultima ? l[l.length - 1] : null) : l.reduce((m, x) => (Math.abs(x.t - cur) < Math.abs(m.t - cur) ? x : m)), c = s && (cur === null || Math.abs(s.t - cur) <= hueco) ? s : null;
  const mover = (e: PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); onCur(desde + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (hasta - desde)); };
  const f = (z: number) => fechaCorta(diaLocal(z / 1000));
  return <section><div className="g-cab"><h3>{titulo}</h3><b>{texto(c ? c.v : media)}</b><small>{unidad} {c ? f(c.t) : T.deMedia}</small></div>
    <div ref={ref} className="lienzo">{w > 0 && <svg width={w} height={ALTO + (conFechas ? 22 : 2)} role="img" aria-label={T.leido(titulo, `${texto(media)} ${unidad}`, texto(Math.min(...vs)), texto(Math.max(...vs)))} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') onCur(null); }}>
      {(desdeCero || plana ? [hi] : [lo, hi]).map((m) => <line key={m} x1={0} x2={w} y1={Y(m)} y2={Y(m)} className="g-reja" />)}<line x1={0} x2={w} y1={ALTO} y2={ALTO} className="g-reja" />
      {raya !== undefined && raya > a && raya < b && <line x1={0} x2={w} y1={Y(raya)} y2={Y(raya)} className="g-media" />}<path d={area} className="g-area" /><path d={d} className="g-linea" />{l.length <= 45 && l.map((x) => <circle key={x.t} cx={X(x.t)} cy={Y(x.v)} r={2.5} className="g-punto" />)}
      <text x={5} y={Y(hi) + 14} className="eje">{texto(hi)}</text>{!desdeCero && !plana && <text x={5} y={Y(lo) - 4} className="eje">{texto(lo)}</text>}
      {conFechas && <><text x={5} y={ALTO + 17} className="eje">{f(ultima ? l[0].t : desde)}</text><text x={w - 5} y={ALTO + 17} textAnchor="end" className="eje">{f(ultima ? l[l.length - 1].t : hasta)}</text></>}
      {c && <g className="cursor"><line x1={X(c.t)} x2={X(c.t)} y1={0} y2={ALTO} /><circle cx={X(c.t)} cy={Y(c.v)} r={4.5} /></g>}</svg>}</div></section>;
}
