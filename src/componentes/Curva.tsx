import { useEffect, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { leerEventos, repartir, type Evento } from '../lib/eventos';
import { cruce, cuerpoDias, curva, frescor, type Cuerpo, type DiaForma } from '../lib/forma42';
import { conSigno, ent, horasMin, hoyIso } from '../lib/formato';
import { hechosHoy } from '../lib/realizado';
import type { DatosWhoop } from '../lib/whoop';
import type { Cargas } from './Forma';
import { Que } from './Duda';
import { useAncho } from './Perfil';
const T = t.curva, IZ = 38, CAB = 34, A1 = 150, A2 = 96, A3 = 48, SEP = 26, sig = conSigno;
const redondo = (m: number) => [5, 10, 20, 25, 50, 100, 200].find((p) => m / p <= 3.2) ?? 400;

/** Forma y fatiga en un panel y frescura en otro, con los mismos días. Si hay evento cerca, prevé cómo se llega. */
export function useEventoCerca() {
  const hoy = hoyIso(), [ev, setEv] = useState<Evento | null>(null);
  useEffect(() => { leerEventos().then(async (l) => setEv(repartir(l, hoyIso(), await hechosHoy(l)).proximos[0] ?? null), () => {}); }, []);
  return ev && ev.fecha > hoy && Date.parse(ev.fecha) - Date.parse(hoy) <= 60 * 864e5 ? ev : null;
}
/** `conHoy`: sin consejo encima, dice también cómo se llega hoy. */
export function Curva({ c: { cs }, w, conHoy }: { c: Cargas; w?: DatosWhoop | null; conHoy?: boolean }) {
  const cu = useMemo(() => cuerpoDias(w), [w]);
  const hoy = hoyIso(), cerca = useEventoCerca(), todo = useMemo(() => curva(cs, hoy, cerca?.fecha), [cs, hoy, cerca]);
  return todo.filter((x) => !x.previsto).length < 14 ? null : <Grafico todo={todo} cu={cu} ev={conHoy ? cerca : null} conHoy={conHoy} />;
}
function Grafico({ todo, cu, ev, conHoy }: { todo: DiaForma[]; cu: Map<string, Cuerpo>; ev: Evento | null; conHoy?: boolean }) {
  const [per, setPer] = useState(90), [sel, setSel] = useState<string | null>(null), [ref, w] = useAncho(), reales = useMemo(() => todo.filter((x) => !x.previsto), [todo]), l = useMemo(() => (per ? todo.slice(Math.max(0, reales.length - per)) : todo), [todo, reales, per]);
  const ih = l.length - 1 - (todo.length - reales.length), i0 = sel ? l.findIndex((x) => x.dia === sel) : ih, i = i0 < 0 ? ih : i0, act = l[i], ult = reales[reales.length - 1], mes = reales[reales.length - 29], fin = todo[todo.length - 1];
  const f = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`)), larga = f(act.dia, { day: 'numeric', month: 'long', year: 'numeric' });
  const paso = (w - IZ - 7) / Math.max(1, l.length - 1), X = (k: number) => IZ + k * paso, con = cu.size > 0, H = CAB + A1 + SEP + CAB + A2 + (con ? SEP + CAB + A3 : 0) + 24, y1 = CAB + A1, y2 = y1 + SEP + CAB, y3 = y2 + A2 + SEP + CAB, y0 = y3 + A3 / 2, bar = Math.max(2, Math.min(12, paso * 0.6)), may = Math.max(...l.map((x) => Math.max(x.forma, x.fatiga))), p1 = redondo(may), t1 = Math.ceil(may / p1) * p1, Y = (v: number) => y1 - (v / t1) * A1;
  const fs = l.map((x) => x.frescura), p2 = redondo(Math.max(0, ...fs) - Math.min(0, ...fs)), hi = Math.max(p2, Math.ceil(Math.max(...fs) / p2) * p2), lo = Math.min(-p2, Math.floor(Math.min(...fs) / p2) * p2), Z = (v: number) => y2 + ((hi - v) / (hi - lo)) * A2;
  const tramo = (g: (x: DiaForma) => number, a: number, b: number) => l.slice(a, b + 1).map((x, k) => `${k ? 'L' : 'M'}${X(a + k).toFixed(1)},${g(x).toFixed(1)}`).join(''), lineas = (g: (x: DiaForma) => number, k: string) => <><path d={tramo(g, 0, ih)} className={`cu-l ${k}`} />{ih < l.length - 1 && <path d={tramo(g, ih, l.length - 1)} className={`cu-l ${k} prev`} />}</>;
  const pon = (k: number) => setSel(l[Math.max(0, Math.min(l.length - 1, k))].dia), mover = (e: PointerEvent<SVGSVGElement>) => { const q = e.currentTarget.getBoundingClientRect(); pon(Math.round((e.clientX - q.left - IZ) / paso)); }, tecla = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); pon(i + d); } };
  // Un rótulo por mes, trimestre o año, según lo que quepa.
  const px = paso * 30.4, cada = px > 44 ? 1 : px > 15 ? 3 : 12, sep = cada === 12 && px * 12 < 40 ? 2 : 1, rot = l.flatMap((x, k) => { const [a, m, d] = x.dia.split('-').map(Number); return d === 1 && (m - 1) % cada === 0 && a % sep === 0 && X(k) < w - 26 ? [{ k, t: cada === 12 ? String(a) : f(x.dia, { month: 'short' }) + (m === 1 ? ` ${String(a).slice(2)}` : '') }] : []; });
  const cua = act.previsto ? undefined : cu.get(act.dia), deta = (q: Cuerpo) => { const s = [q.vfc && T.det.vfc(ent(q.vfc[0]), ent(q.vfc[1])), q.rep && T.det.rep(ent(q.rep[0]), ent(q.rep[1])), q.sueno && T.det.sueno(horasMin(q.sueno[0] * 60), horasMin(q.sueno[1] * 60))].filter(Boolean).join(', '); return `${s.charAt(0).toUpperCase()}${s.slice(1)}.`; };
  const cambio = mes ? ult.forma - mes.forma : null;
  return <section className="bloque mes-c curva"><h2>{T.titulo}</h2>{cambio !== null && <p className="frase">{T.cambio(Math.round(cambio), ent(ult.forma))}</p>}<p className="ayuda">{T.intro}</p>
    {conHoy && <p className="cu-hoy"><b>{T.f[frescor(ult.frescura)]}</b>{ev && <span>{T.evento(f(ev.fecha, { day: 'numeric', month: 'long' }), ent(fin.forma), sig(fin.frescura))} <Link to={`/evento/${ev.id}`}>{ev.nombre}</Link></span>}</p>}
    <div className="elige" role="group" aria-label={t.cuerpo.periodo}>{[90, 365, 0].filter((p) => !p || reales.length > p / 2).map((p) => <button key={p} aria-pressed={per === p} onClick={() => { setPer(p); setSel(null); }}>{t.cuerpo.p[p]}</button>)}</div>
    <div className="mc-dia"><b>{larga}</b><span>{act.previsto ? T.previsto : T.carga(ent(act.carga))}</span></div>
    <div ref={ref} className="lienzo">{w > 0 && <svg width={w} height={H} role="slider" tabIndex={0} aria-label={T.titulo} aria-valuemin={1} aria-valuemax={l.length} aria-valuenow={i + 1} aria-valuetext={`${larga}. ${T.forma}: ${ent(act.forma)}. ${T.fatiga}: ${ent(act.fatiga)}. ${T.frescura}: ${sig(act.frescura)}`} onKeyDown={tecla} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }}>
      {Array.from({ length: Math.round(t1 / p1) + 1 }, (_, k) => k * p1).map((q) => <g key={q}><line x1={IZ} x2={w} y1={Y(q)} y2={Y(q)} className="g-reja" /><text x={0} y={Y(q) + 4} className="eje">{q}</text></g>)}
      {lineas((x) => Y(x.fatiga), 'fatiga')}{lineas((x) => Y(x.forma), 'forma')}
      {Array.from({ length: Math.round((hi - lo) / p2) + 1 }, (_, k) => lo + k * p2).map((q) => <g key={q}><line x1={IZ} x2={w} y1={Z(q)} y2={Z(q)} className={q ? 'g-reja' : 'cu-cero'} /><text x={0} y={Z(q) + 4} className="eje">{q < 0 ? `−${-q}` : q}</text></g>)}
      <path d={`${tramo((x) => Z(x.frescura), 0, ih)}L${X(ih)},${Z(0)}L${X(0)},${Z(0)}Z`} className="cu-a" />{lineas((x) => Z(x.frescura), 'fresc')}
      {con && <><line x1={IZ} x2={w} y1={y0} y2={y0} className="cu-cero" />{l.map((x, k) => { const q = cu.get(x.dia); if (!q || x.previsto) return null; const h = Math.max(2, (Math.min(2, Math.abs(q.v)) / 2) * (A3 / 2)); return <rect key={x.dia} x={X(k) - bar / 2} y={q.v >= 0 ? y0 - h : y0} width={bar} height={h} className="cu-b" data-r={q.como} />; })}</>}
      <line x1={X(i)} x2={X(i)} y1={CAB - 2} y2={con ? y3 + A3 : y2 + A2} className="cu-c" /><circle cx={X(i)} cy={Y(act.fatiga)} r={5} className="cu-p fatiga" /><circle cx={X(i)} cy={Y(act.forma)} r={5} className="cu-p forma" /><circle cx={X(i)} cy={Z(act.frescura)} r={5} className="cu-p fresc" />
      {rot.map((r) => <text key={r.k} x={Math.max(IZ, X(r.k))} y={H - 4} textAnchor="middle" className="eje">{r.t}</text>)}</svg>}
      {w > 0 && <><p className="pi-tt cu-t" style={{ top: 2 }}><i data-c="forma" />{T.forma} <b>{ent(act.forma)}</b><Que k="forma" /><i data-c="fatiga" />{T.fatiga} <b>{ent(act.fatiga)}</b><Que k="fatiga" /></p><p className="pi-tt cu-t" style={{ top: y2 - 30 }}>{T.frescura} <b>{sig(act.frescura)}</b><small>{T.n[frescor(act.frescura)]}</small><Que k="frescura" /></p>{con && <p className="pi-tt cu-t" style={{ top: y3 - 30 }}>{T.cuerpo} {cua && <small>{T.r[cua.como]}</small>}</p>}</>}</div>
    {con && !act.previsto && <p className="cu-x" aria-live="polite">{cua ? <><b>{T.x[cruce(frescor(act.frescura), cua.como)]}</b><span>{deta(cua)}</span></> : <span>{T.sinCuerpo}</span>}</p>}
    <p className="ayuda">{con ? T.notaW : T.nota}</p></section>;
}
