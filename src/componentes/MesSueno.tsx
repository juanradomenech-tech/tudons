import { useMemo, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { diasDelMes, dormidoDe, FASES, repartoCien, type Fase, type NocheDia } from '@tudons/core';
import { t } from '../i18n/es';
import { useAncho } from './Perfil';
const T = t.cuerpo, h = (m: number) => T.durF(Math.round(m)), PILA: Fase[] = ['prof', 'lig', 'rem', 'des'];

/** Reparto de la noche en círculo: los mismos colores y el mismo orden que las barras. */
export function Rosco({ min, dormido }: { min: Partial<Record<Fase, number>>; dormido: number }) {
  const fs = FASES.filter((f) => (min[f] ?? 0) > 0), tot = fs.reduce((a, f) => a + min[f]!, 0), pc = repartoCien(fs.map((f) => min[f]!)); if (!tot) return null;
  const R = 92, C = 2 * Math.PI * R, H = fs.length > 1 ? 3 : 0; let ac = 0;
  return <svg className="rosco" viewBox="0 0 300 300" role="img" aria-label={T.rosco(fs.map((f, i) => `${T.fase[f]}, ${pc[i]} %`))}>
    {fs.map((f, i) => { const p = min[f]! / tot, ini = ac; ac += p; const a = (ini + p / 2) * 2 * Math.PI - Math.PI / 2; return <g key={f} data-f={f}><circle cx={150} cy={150} r={R} strokeDasharray={`${Math.max(1, p * C - H)} ${C}`} strokeDashoffset={-ini * C} transform="rotate(-90 150 150)" /><text x={150 + Math.cos(a) * 131} y={150 + Math.sin(a) * 131 + 6} textAnchor="middle">{pc[i]} %</text></g>; })}
    <text className="r-n" x={150} y={156} textAnchor="middle">{h(dormido)}</text><text className="r-t" x={150} y={180} textAnchor="middle">{T.dormido}</text></svg>;
}

/** Lo que se enseña debajo del gráfico: cambia con la noche elegida. `mes`: las noches que hay ese mes. */
type Pie = (dia: string, mes: string[]) => ReactNode;
/** Las fases de cada noche del mes, apiladas por días. */
export function MesSueno({ l, fuente, pie }: { l: NocheDia[]; fuente?: string; pie?: Pie }) {
  const meses = useMemo(() => [...new Set(l.filter((n) => dormidoDe(n) > 0).map((n) => n.dia.slice(0, 7)))].sort(), [l]); return meses.length ? <Mes l={l} meses={meses} fuente={fuente} pie={pie} /> : null;
}
function Mes({ l, meses, fuente, pie }: { l: NocheDia[]; meses: string[]; fuente?: string; pie?: Pie }) {
  const [cual, setCual] = useState<string | null>(null), [sel, setSel] = useState<string | null>(null), [ref, w] = useAncho();
  const mes = cual && meses.includes(cual) ? cual : meses[meses.length - 1], ds = useMemo(() => diasDelMes(l, mes), [l, mes]);
  const con = ds.filter((d) => d.n), im = meses.indexOf(mes), act = con.find((d) => d.dia === sel) ?? con[con.length - 1], n = act.n!, ia = con.indexOf(act), tot = (x: NocheDia) => dormidoDe(x) + x.min.des, med = (f: Fase) => con.reduce((a, d) => a + d.n!.min[f], 0) / con.length;
  const H = 230, IZ = 34, tope = Math.max(2, Math.ceil(Math.max(...con.map((d) => tot(d.n!))) / 120) * 2), y = (min: number) => H - (min / 60 / tope) * (H - 10), paso = (w - IZ) / ds.length, an = Math.max(3, Math.min(24, paso * 0.72)), cada = paso < 17 ? 5 : paso < 24 ? 2 : 1;
  const nombre = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`)), titulo = nombre(`${mes}-15`, { month: 'long', year: 'numeric' });
  const pcs = repartoCien(FASES.map((f) => n.min[f])), leido = `${nombre(act.dia, { weekday: 'long', day: 'numeric', month: 'long' })}. ${T.dormido}: ${h(dormidoDe(n))}. ${FASES.map((f, j) => `${T.fase[f]}: ${h(n.min[f])}, ${pcs[j]} %`).join('. ')}`;
  const mover = (e: PointerEvent<SVGSVGElement>) => { const q = e.currentTarget.getBoundingClientRect(), i = Math.floor((e.clientX - q.left - IZ) / paso); const c = con.reduce((a, d) => (Math.abs(ds.indexOf(d) - i) < Math.abs(ds.indexOf(a) - i) ? d : a)); setSel(c.dia); };
  const tecla = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); setSel(con[Math.min(con.length - 1, Math.max(0, ia + d))].dia); } };
  const ir = (d: number) => { setCual(meses[im + d]); setSel(null); };
  return <div className="mes-s"><div className="noche-cab"><h3>{T.mes(titulo)}</h3>{meses.length > 1 && <div className="acciones izq"><button className="b sec" disabled={im === 0} onClick={() => ir(-1)}>{T.antes}</button><button className="b sec" disabled={im === meses.length - 1} onClick={() => ir(1)}>{T.despues}</button></div>}</div>
    <div className="mes-dice" aria-hidden="true"><b>{nombre(act.dia, { weekday: 'short', day: 'numeric', month: 'short' })}</b><b className="m-d">{h(dormidoDe(n))}<small>{T.dormido.toLowerCase()}</small></b>{FASES.map((f, j) => <span key={f} data-f={f}><i />{T.fase[f]}<b>{h(n.min[f])}</b><small>{pcs[j]} %</small></span>)}</div>
    <div ref={ref} className="lienzo">{w > 0 && <svg width={w} height={H + 26} role="slider" tabIndex={0} aria-label={T.mes(titulo)} aria-valuemin={1} aria-valuemax={con.length} aria-valuenow={ia + 1} aria-valuetext={leido} onKeyDown={tecla} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }}>
      {Array.from({ length: tope / 2 + 1 }, (_, i) => i * 2).map((q) => <g key={q}><line x1={IZ} x2={w} y1={y(q * 60)} y2={y(q * 60)} className="g-reja" /><text x={0} y={y(q * 60) + 5} className="eje">{q} h</text></g>)}
      <rect x={IZ + ds.indexOf(act) * paso} y={0} width={paso} height={H} className="m-sel" />
      {ds.map((d, i) => { if (!d.n) return null; let ac = 0; const x = IZ + i * paso + (paso - an) / 2; return <g key={d.dia} className={d === act ? '' : 'otra'}>{PILA.map((f) => { const v = d.n!.min[f]; if (!v) return null; const a = y(ac), b = y((ac += v)); return <rect key={f} data-f={f} x={x} y={b + 1} width={an} height={Math.max(1, a - b - 2)} rx={Math.min(3, an / 4)} />; })}</g>; })}
      {ds.map((d, i) => ((i + 1) % cada === 0 || i === 0) && <text key={d.dia} x={IZ + (i + 0.5) * paso} y={H + 20} textAnchor="middle" className={d === act ? 'eje m-act' : 'eje'}>{i + 1}</text>)}</svg>}</div>
    <p className="ayuda">{T.mediaMes(con.length, h(con.reduce((a, d) => a + dormidoDe(d.n!), 0) / con.length), FASES.map((f) => `${T.fase[f]}: ${h(med(f))}`))}{fuente && ` ${fuente}`}</p>{pie?.(act.dia, con.map((d) => d.dia))}</div>;
}
