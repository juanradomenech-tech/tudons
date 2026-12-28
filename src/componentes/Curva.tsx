import { useEffect, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { leerEventos, repartir, type Evento } from '../lib/eventos';
import { curva, frescor, type DiaForma } from '../lib/forma42';
import { conSigno, ent, hoyIso } from '../lib/formato';
import { hechosHoy } from '../lib/realizado';
import type { Cargas } from './Forma';
import { useAncho } from './Perfil';
const T = t.curva, IZ = 38, CAB = 34, A1 = 150, A2 = 96, SEP = 26, sig = conSigno;
const redondo = (m: number) => [5, 10, 20, 25, 50, 100, 200].find((p) => m / p <= 3.2) ?? 400;

/** Forma y fatiga en un panel y frescura en otro, con los mismos días. Si hay evento cerca, prevé cómo se llega. */
export function useEventoCerca() {
  const hoy = hoyIso(), [ev, setEv] = useState<Evento | null>(null);
  useEffect(() => { leerEventos().then(async (l) => setEv(repartir(l, hoyIso(), await hechosHoy(l)).proximos[0] ?? null), () => {}); }, []);
  return ev && ev.fecha > hoy && Date.parse(ev.fecha) - Date.parse(hoy) <= 60 * 864e5 ? ev : null;
}
/** `conHoy`: sin consejo encima, dice también cómo se llega hoy. */
export function Curva({ c: { cs }, conHoy }: { c: Cargas; conHoy?: boolean }) {
  const hoy = hoyIso(), cerca = useEventoCerca(), todo = useMemo(() => curva(cs, hoy, cerca?.fecha), [cs, hoy, cerca]);
  return todo.filter((x) => !x.previsto).length < 14 ? null : <Grafico todo={todo} ev={conHoy ? cerca : null} conHoy={conHoy} />;
}
function Grafico({ todo, ev, conHoy }: { todo: DiaForma[]; ev: Evento | null; conHoy?: boolean }) {
  const [per, setPer] = useState(90), [sel, setSel] = useState<string | null>(null), [ref, w] = useAncho(), reales = useMemo(() => todo.filter((x) => !x.previsto), [todo]), l = useMemo(() => (per ? todo.slice(Math.max(0, reales.length - per)) : todo), [todo, reales, per]);
  const ih = l.length - 1 - (todo.length - reales.length), i0 = sel ? l.findIndex((x) => x.dia === sel) : ih, i = i0 < 0 ? ih : i0, act = l[i], ult = reales[reales.length - 1], mes = reales[reales.length - 29], fin = todo[todo.length - 1];
  const f = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`)), larga = f(act.dia, { day: 'numeric', month: 'long', year: 'numeric' });
  const paso = (w - IZ - 7) / Math.max(1, l.length - 1), X = (k: number) => IZ + k * paso, H = CAB + A1 + SEP + CAB + A2 + 24, y1 = CAB + A1, y2 = y1 + SEP + CAB, may = Math.max(...l.map((x) => Math.max(x.forma, x.fatiga))), p1 = redondo(may), t1 = Math.ceil(may / p1) * p1, Y = (v: number) => y1 - (v / t1) * A1;
  const fs = l.map((x) => x.frescura), p2 = redondo(Math.max(0, ...fs) - Math.min(0, ...fs)), hi = Math.max(p2, Math.ceil(Math.max(...fs) / p2) * p2), lo = Math.min(-p2, Math.floor(Math.min(...fs) / p2) * p2), Z = (v: number) => y2 + ((hi - v) / (hi - lo)) * A2;
  const tramo = (g: (x: DiaForma) => number, a: number, b: number) => l.slice(a, b + 1).map((x, k) => `${k ? 'L' : 'M'}${X(a + k).toFixed(1)},${g(x).toFixed(1)}`).join(''), lineas = (g: (x: DiaForma) => number, k: string) => <><path d={tramo(g, 0, ih)} className={`cu-l ${k}`} />{ih < l.length - 1 && <path d={tramo(g, ih, l.length - 1)} className={`cu-l ${k} prev`} />}</>;
  const pon = (k: number) => setSel(l[Math.max(0, Math.min(l.length - 1, k))].dia), mover = (e: PointerEvent<SVGSVGElement>) => { const q = e.currentTarget.getBoundingClientRect(); pon(Math.round((e.clientX - q.left - IZ) / paso)); }, tecla = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); pon(i + d); } };
  // Un rótulo por mes, trimestre o año, según lo que quepa.
  const px = paso * 30.4, cada = px > 44 ? 1 : px > 15 ? 3 : 12, sep = cada === 12 && px * 12 < 40 ? 2 : 1, rot = l.flatMap((x, k) => { const [a, m, d] = x.dia.split('-').map(Number); return d === 1 && (m - 1) % cada === 0 && a % sep === 0 && X(k) < w - 26 ? [{ k, t: cada === 12 ? String(a) : f(x.dia, { month: 'short' }) + (m === 1 ? ` ${String(a).slice(2)}` : '') }] : []; });
  const cambio = mes ? ult.forma - mes.forma : null;
  return <section className="bloque mes-c curva"><h2>{T.titulo}</h2>{cambio !== null && <p className="frase">{T.cambio(Math.round(cambio), ent(ult.forma))}</p>}<p className="ayuda">{T.intro}</p>
    {conHoy && <p className="cu-hoy"><b>{T.f[frescor(ult.frescura)]}</b>{ev && <span>{T.evento(f(ev.fecha, { day: 'numeric', month: 'long' }), ent(fin.forma), sig(fin.frescura))} <Link to={`/evento/${ev.id}`}>{ev.nombre}</Link></span>}</p>}
    <div className="elige" role="group" aria-label={t.cuerpo.periodo}>{[90, 365, 0].filter((p) => !p || reales.length > p / 2).map((p) => <button key={p} aria-pressed={per === p} onClick={() => { setPer(p); setSel(null); }}>{t.cuerpo.p[p]}</button>)}</div>
    <div className="mc-dia"><b>{larga}</b><span>{act.previsto ? T.previsto : T.carga(ent(act.carga))}</span></div>
    <div ref={ref} className="lienzo">{w > 0 && <svg width={w} height={H} role="slider" tabIndex={0} aria-label={T.titulo} aria-valuemin={1} aria-valuemax={l.length} aria-valuenow={i + 1} aria-valuetext={`${larga}. ${T.forma}: ${ent(act.forma)}. ${T.fatiga}: ${ent(act.fatiga)}. ${T.frescura}: ${sig(act.frescura)}`} onKeyDown={tecla} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }}>
      <circle cx={6} cy={CAB - 19} r={6} className="cu-p forma" /><text x={18} y={CAB - 13} className="mc-n">{T.forma} <tspan className="cu-v">{ent(act.forma)}</tspan></text><circle cx={136} cy={CAB - 19} r={6} className="cu-p fatiga" /><text x={148} y={CAB - 13} className="mc-n">{T.fatiga} <tspan className="cu-v">{ent(act.fatiga)}</tspan></text>
      {Array.from({ length: Math.round(t1 / p1) + 1 }, (_, k) => k * p1).map((q) => <g key={q}><line x1={IZ} x2={w} y1={Y(q)} y2={Y(q)} className="g-reja" /><text x={0} y={Y(q) + 4} className="eje">{q}</text></g>)}
      {lineas((x) => Y(x.fatiga), 'fatiga')}{lineas((x) => Y(x.forma), 'forma')}
      <text x={0} y={y2 - 13} className="mc-n">{T.frescura} <tspan className="cu-v">{sig(act.frescura)}</tspan><tspan className="mc-m">{`  ${T.n[frescor(act.frescura)]}`}</tspan></text>
      {Array.from({ length: Math.round((hi - lo) / p2) + 1 }, (_, k) => lo + k * p2).map((q) => <g key={q}><line x1={IZ} x2={w} y1={Z(q)} y2={Z(q)} className={q ? 'g-reja' : 'cu-cero'} /><text x={0} y={Z(q) + 4} className="eje">{q < 0 ? `−${-q}` : q}</text></g>)}
      <path d={`${tramo((x) => Z(x.frescura), 0, ih)}L${X(ih)},${Z(0)}L${X(0)},${Z(0)}Z`} className="cu-a" />{lineas((x) => Z(x.frescura), 'fresc')}
      <line x1={X(i)} x2={X(i)} y1={CAB - 2} y2={y2 + A2} className="cu-c" /><circle cx={X(i)} cy={Y(act.fatiga)} r={5} className="cu-p fatiga" /><circle cx={X(i)} cy={Y(act.forma)} r={5} className="cu-p forma" /><circle cx={X(i)} cy={Z(act.frescura)} r={5} className="cu-p fresc" />
      {rot.map((r) => <text key={r.k} x={Math.max(IZ, X(r.k))} y={H - 4} textAnchor="middle" className="eje">{r.t}</text>)}</svg>}</div>
    <p className="ayuda">{T.nota}</p></section>;
}
