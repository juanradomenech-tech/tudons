import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { t } from '../i18n/es';
import { diaPos, porAnios, posDia, type Anio, type MedidaAnio } from '../lib/anios';
import { ent, hoyIso } from '../lib/formato';
import type { Cargas } from './Forma';
import { deAnios } from '../lib/frases';
import { useAncho } from './Perfil';
const T = t.anios, IZ = 46, CAB = 14, ALTO = 230, U: Record<MedidaAnio, string> = { km: 'km', h: 'h', m: 'm' };

/** Lo acumulado este año contra cualquier otro, con las mismas fechas. */
export function Anios({ c: { ss } }: { c: Cargas }) { const hoy = hoyIso(), l = useMemo(() => porAnios(ss ?? [], hoy), [ss, hoy]); return l.length < 2 ? null : <Grafico l={l} hoy={hoy} />; }
function Grafico({ l, hoy }: { l: Anio[]; hoy: string }) {
  const [k, setK] = useState<MedidaAnio>('km'), [con, setCon] = useState(l[1].a), [sel, setSel] = useState<number | null>(null), [ref, w] = useAncho(), este = l[0], otro = l.find((x) => x.a === con) ?? l[1], i = sel ?? (este.a === Number(hoy.slice(0, 4)) ? posDia(hoy) : 365);
  const may = Math.max(...l.map((x) => x.v[k][x.v[k].length - 1])), p = [10, 25, 50, 100, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 25000, 50000].find((x) => may / x <= 4) ?? 100000, top = Math.ceil(may / p) * p || p, X = (d: number) => IZ + (d / 365) * (w - IZ - 4), Y = (v: number) => CAB + ALTO * (1 - v / top);
  const fr = deAnios(l, hoy), en = (a: Anio) => a.v[k][i], tx = (v: number | undefined) => (v === undefined ? '–' : `${ent(v)} ${U[k]}`), a = en(este), b = en(otro)!, fecha = new Intl.DateTimeFormat(t.local, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(diaPos(i));
  const linea = (x: Anio) => x.v[k].map((v, d) => `${d ? 'L' : 'M'}${X(d).toFixed(1)},${Y(v).toFixed(1)}`).join(''), pon = (d: number) => setSel(Math.max(0, Math.min(365, d))), mover = (e: PointerEvent<SVGSVGElement>) => { const q = e.currentTarget.getBoundingClientRect(); pon(Math.round(((e.clientX - q.left - IZ) / (w - IZ - 4)) * 365)); }, tecla = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); pon(i + d); } };
  return <section className="bloque mes-c anios"><h2>{T.titulo}</h2>{fr && <p className="frase">{T.frase(ent(fr.km), fr.dif, ent(Math.abs(fr.dif)), fr.con)}</p>}<p className="ayuda">{T.intro}</p>
    <div className="elige" role="group" aria-label={T.medida}>{(['km', 'h', 'm'] as const).map((x) => <button key={x} aria-pressed={k === x} onClick={() => setK(x)}>{T.k[x]}</button>)}</div>
    <label className="an-con">{T.con}<select value={otro.a} onChange={(e) => setCon(Number(e.target.value))}>{l.slice(1).map((x) => <option key={x.a}>{x.a}</option>)}</select></label>
    <div className="mc-dia"><b>{T.hasta(fecha)}</b><span className="an-l"><i data-a="este" />{este.a}: <b>{tx(a)}</b></span><span className="an-l"><i data-a="otro" />{otro.a}: <b>{tx(b)}</b></span>{a !== undefined && <span>{T.dif(Math.round(a) - Math.round(b), `${ent(Math.abs(Math.round(a) - Math.round(b)))} ${U[k]}`)}</span>}</div>
    <div ref={ref} className="lienzo">{w > 0 && <svg width={w} height={CAB + ALTO + 24} role="slider" tabIndex={0} aria-label={T.titulo} aria-valuemin={0} aria-valuemax={365} aria-valuenow={i} aria-valuetext={`${T.hasta(fecha)}. ${este.a}: ${tx(a)}. ${otro.a}: ${tx(b)}`} onKeyDown={tecla} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }}>
      {Array.from({ length: Math.round(top / p) + 1 }, (_, q) => q * p).map((q) => <g key={q}><line x1={IZ} x2={w} y1={Y(q)} y2={Y(q)} className="g-reja" /><text x={0} y={Y(q) + 4} className="eje">{ent(q)}</text></g>)}
      {l.filter((x) => x !== este && x !== otro).map((x) => <path key={x.a} d={linea(x)} className="an-r" />)}<path d={linea(otro)} className="an-o" /><path d={linea(este)} className="an-e" />
      <line x1={X(i)} x2={X(i)} y1={CAB} y2={CAB + ALTO} className="cu-c" /><circle cx={X(i)} cy={Y(b)} r={5} className="an-po" />{a !== undefined && <circle cx={X(i)} cy={Y(a)} r={5} className="an-pe" />}
      {Array.from({ length: 12 }, (_, m) => m).filter((m) => w > 560 || m % 2 === 0).map((m) => <text key={m} x={X(posDia(`2024-${String(m + 1).padStart(2, '0')}-15`))} y={CAB + ALTO + 19} textAnchor="middle" className="eje">{new Intl.DateTimeFormat(t.local, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, m, 15)))}</text>)}</svg>}</div>
    <details className="ver-t"><summary>{t.forma.numeros}</summary><div className="rueda"><table className="tabla"><thead><tr>{T.col.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{l.map((x) => { const z = (q: MedidaAnio) => x.v[q][x.v[q].length - 1]; return <tr key={x.a}><td>{x.a}{x === este && x.a === Number(hoy.slice(0, 4)) && <small> ({t.forma.esta})</small>}</td><td>{ent(x.n)}</td><td>{ent(z('km'))}</td><td>{ent(z('h'))}</td><td>{ent(z('m'))}</td></tr>; })}</tbody></table></div></details>
    <p className="ayuda">{T.nota}</p></section>;
}
