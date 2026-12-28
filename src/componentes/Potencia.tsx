import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { diaLocal, ent, fechaCorta, hoyIso } from '../lib/formato';
import { DUR, escala, mejoresMes, type Dur } from '../lib/potencia';
import type { Cargas } from './Forma';
import { dePotencia } from '../lib/frases';
import { Que } from './Duda';
import { useAncho } from './Perfil';
const T = t.potencia, IZ = 38, ALTO = 92, CAB = 34, SEP = 24;

/** Cómo cambian los mejores vatios mes a mes. Un panel por duración, con los mismos meses uno debajo de otro. */
export function Potencia({ c: { ss, yo } }: { c: Cargas }) {
  const hoy = hoyIso(), todo = useMemo(() => mejoresMes(ss ?? [], hoy), [ss, hoy]); return todo.length < 2 ? null : <Grafico todo={todo} n={(ss ?? []).length} peso={yo?.peso ?? null} />;
}
function Grafico({ todo, n, peso }: { todo: ReturnType<typeof mejoresMes>; n: number; peso: number | null }) {
  const [per, setPer] = useState(24), [sel, setSel] = useState<string | null>(null), [ref, w] = useAncho(), l = useMemo(() => (per ? todo.slice(-per) : todo), [todo, per]);
  const act = l.find((x) => x.mes === sel) ?? [...l].reverse().find((x) => x.n) ?? l[l.length - 1], ia = l.indexOf(act), antes = todo.find((x) => x.mes === `${Number(act.mes.slice(0, 4)) - 1}${act.mes.slice(4)}`), H = DUR.length * (CAB + ALTO + SEP), paso = (w - IZ) / l.length, X = (i: number) => IZ + (i + 0.5) * paso;
  const nombre = (m: string, o: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' }) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${m}-15T12:00Z`)), val = (d: Dur) => act.v[d]?.w, base = act.v[1200]?.w;
  const fr = useMemo(() => dePotencia(todo), [todo]);
  const mover = (e: PointerEvent<SVGSVGElement>) => { const q = e.currentTarget.getBoundingClientRect(); setSel(l[Math.max(0, Math.min(l.length - 1, Math.floor((e.clientX - q.left - IZ) / paso)))].mes); };
  const tecla = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); setSel(l[Math.max(0, Math.min(l.length - 1, ia + d))].mes); } };
  // Un rótulo por mes si caben; si no, los trimestres, los semestres o los años.
  const cada = paso > 34 ? 1 : paso > 13 ? 3 : paso > 7 ? 6 : 12, rot = (m: string) => (Number(m.slice(5)) - 1) % cada === 0 && !(cada === 12 && paso < 3.4 && Number(m.slice(0, 4)) % 2);
  return <section className="bloque mes-c poten"><h2>{T.titulo}</h2>{fr && <p className="frase">{T.frase(ent(fr.w), nombre(fr.mes), fr.dif)}</p>}<p className="ayuda">{T.intro}</p>
    <div className="elige" role="group" aria-label={t.cuerpo.periodo}>{[12, 24, 0].filter((p) => p === 0 || todo.length > p / 2).map((p) => <button key={p} aria-pressed={per === p} onClick={() => { setPer(p); setSel(null); }}>{T.p[p]}</button>)}</div>
    <div className="mc-dia"><b>{nombre(act.mes)}</b><span>{act.n ? T.salidas(act.n) : T.sin}{base ? `. ${T.ftp(ent(base * 0.95))}` : ''}{base && <Que k="ftp" />}</span></div>
    <div ref={ref} className="lienzo">{w > 0 && <svg width={w} height={H + 16} role="slider" tabIndex={0} aria-label={T.titulo} aria-valuemin={1} aria-valuemax={l.length} aria-valuenow={ia + 1} aria-valuetext={`${nombre(act.mes)}. ${DUR.map((d) => `${T.d[d]}: ${val(d) ? `${ent(val(d)!)} W` : T.sinDato}`).join('. ')}`} onKeyDown={tecla} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }}>
      <rect x={IZ + ia * paso} y={CAB - 4} width={Math.max(2, paso)} height={H - CAB - 4} className="m-sel" />
      {DUR.map((d, j) => {
        const p = l.flatMap((m, i) => (m.v[d] ? [{ i, w: m.v[d]!.w }] : [])), y0 = j * (CAB + ALTO + SEP) + CAB + ALTO, v = val(d), a = antes?.v[d]?.w, dif = v && a ? Math.round(v - a) : null;
        const cab = <><text x={0} y={y0 - ALTO - 14} className="mc-n">{T.d[d]}</text><text x={w} y={y0 - ALTO - 14} textAnchor="end" className="mc-v">{v ? `${ent(v)} W` : '–'}<tspan className="mc-m">{v && peso ? `  ${T.wkg((v / peso).toFixed(1).replace('.', ','))}` : ''}{dif !== null && w > 480 ? `  ${T.anoAntes(dif)}` : ''}</tspan></text></>;
        if (!p.length) return <g key={d}>{cab}</g>; const ejes = escala(p.map((x) => x.w)), lo = ejes[0], hi = ejes[ejes.length - 1], y = (x: number) => y0 - ((x - lo) / (hi - lo)) * ALTO, mx = p.reduce((q, x) => (x.w > q.w ? x : q)), r = paso > 17 ? 4 : 0, sola = (x: { i: number }) => !p.some((q) => Math.abs(q.i - x.i) === 1);
        return <g key={d}>{cab}{ejes.map((q) => <g key={q}><line x1={IZ} x2={w} y1={y(q)} y2={y(q)} className="g-reja" /><text x={0} y={y(q) + 4} className="eje">{q}</text></g>)}
          <path d={p.map((x, k) => `${k && x.i - p[k - 1].i === 1 ? 'L' : 'M'}${X(x.i).toFixed(1)},${y(x.w).toFixed(1)}`).join('')} className="po-l" />{p.map((x) => (r || x === mx || x.i === ia || sola(x)) && <circle key={x.i} cx={X(x.i)} cy={y(x.w)} r={x.i === ia ? 6 : x === mx ? 5 : r || 3} className={x === mx ? 'po-m' : 'po-p'} />)}</g>; })}
      {l.map((m, i) => rot(m.mes) && <text key={m.mes} x={X(i)} y={H + 6} textAnchor="middle" className={m === act ? 'eje m-act' : 'eje'}>{cada === 12 ? m.mes.slice(0, 4) : `${nombre(m.mes, { month: 'short' })}${m.mes.endsWith('-01') || i === 0 ? ` ${m.mes.slice(2, 4)}` : ''}`}</text>)}</svg>}</div>
    <ul className="po-s">{DUR.map((d) => { const q = act.v[d]; return q && <li key={d}><span>{T.d[d]}</span><Link to={`/salida/${q.s.id}`}>{fechaCorta(diaLocal(q.s.inicio))}, {q.s.nombre}</Link></li>; })}</ul>
    <p className="ayuda">{T.nota(ent(n))}</p></section>;
}
