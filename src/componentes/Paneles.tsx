import type { KeyboardEvent, PointerEvent } from 'react';
import { t } from '../i18n/es';
import { ent, horasMin, km1 } from '../lib/formato';
import { FASES, repartoCien, type Fase } from '@tudons/core';
import type { Fases } from '../lib/mesDatos';
import { Que } from './Duda';
import { useAncho } from './Perfil';
const PILA: Fase[] = ['prof', 'lig', 'rem', 'des'], IZ = 34, ALTO = 92, CAB = 34, SEP = 22;
export interface Columna { id: string; /** Rótulo del eje; vacío si no cabe. */ rot: string; larga: string }
export interface Serie { k: 'carga' | 'horas' | 'esf' | 'rec' | 'sueno'; n: string; v: (number | null)[]; /** Aún puede subir: se dibuja hueca y no cuenta en la media. */ curso?: (i: number) => boolean; /** Reparto por fases: se dibujan apiladas, con el tiempo despierto encima. */ fases?: (Fases | null)[] }
const redondos = (m: number, l: number[]) => { const p = l.find((x) => m / x <= 3) ?? l[l.length - 1] * Math.ceil(m / l[l.length - 1] / 3); return Array.from({ length: Math.max(1, Math.ceil(m / p)) + 1 }, (_, i) => i * p); };
/** Cómo se escribe y se escala cada medida. La recuperación y el esfuerzo tienen tope fijo, para comparar periodos. */
const M: Record<Serie['k'], { tx: (v: number) => string; u: string; ejes: (m: number) => number[]; eje?: (v: number) => number; nivel?: (v: number) => string }> = {
  carga: { tx: ent, u: '', ejes: (m) => redondos(m, [25, 50, 100, 200, 500, 1000]) }, horas: { tx: (v) => horasMin(Math.round(v * 3600)), u: ' h', ejes: (m) => redondos(m, [2, 5, 10, 20, 50]) }, esf: { tx: km1, u: '', ejes: () => [0, 7, 14, 21] },
  rec: { tx: ent, u: ' %', ejes: () => [0, 50, 100], nivel: (v) => (v >= 67 ? 'alta' : v >= 34 ? 'media' : 'baja') }, sueno: { tx: (v) => horasMin(v * 60), u: ' h', ejes: (m) => (m > 540 ? [0, 240, 480, 720] : [0, 240, 480]), eje: (v) => v / 60 },
};
export const escrito = (k: Serie['k'], v: number | null) => (v === null ? '–' : `${M[k].tx(v)}${M[k].u}`);

/** Varias medidas en barras con las mismas columnas, una debajo de otra. Se elige una columna y se leen todas. */
export function Paneles({ titulo, cols, series, i, onI }: { titulo: string; cols: Columna[]; series: Serie[]; i: number; onI: (i: number) => void }) {
  const [ref, w] = useAncho(), T = t.mesD, H = series.length * (CAB + ALTO + SEP) + 6, paso = (w - IZ) / cols.length, an = Math.max(3, Math.min(56, paso * (paso > 60 ? 0.5 : 0.72))), media = (s: Serie) => { const x = s.v.filter((v, j): v is number => v !== null && !s.curso?.(j)); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };
  const tope = (j: number) => Math.max(0, Math.min(cols.length - 1, j)), mover = (e: PointerEvent<SVGSVGElement>) => { const q = e.currentTarget.getBoundingClientRect(); onI(tope(Math.floor((e.clientX - q.left - IZ) / paso))); };
  const tecla = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); onI(tope(i + d)); } }, dice = (s: Serie) => `${escrito(s.k, s.v[i])}${s.v[i] !== null && s.curso?.(i) ? ` ${T.hastaAhora}` : ''}`;
  const conF = series.find((s) => s.fases?.some(Boolean)), fi = conF?.fases?.[i], pcs = fi && repartoCien(FASES.map((f) => fi[f]));
  return <><div ref={ref} className="lienzo paneles">{w > 0 && <svg width={w} height={H + 20} role="slider" tabIndex={0} aria-label={titulo} aria-valuemin={1} aria-valuemax={cols.length} aria-valuenow={i + 1} aria-valuetext={`${cols[i].larga}. ${series.map((s) => `${s.n}: ${dice(s)}`).join('. ')}`} onKeyDown={tecla} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }}>
    <rect x={IZ + i * paso} y={CAB - 4} width={paso} height={H - CAB} className="m-sel" />
    {series.map((s, j) => {
      const m = M[s.k], y0 = j * (CAB + ALTO + SEP) + CAB + ALTO, may = Math.max(0, ...s.v.map((v, k) => Math.max(v ?? 0, s.fases?.[k] ? PILA.reduce((a, f) => a + s.fases![k]![f], 0) : 0))), ejes = m.ejes(may), alto = Math.max(ejes[ejes.length - 1], may), y = (v: number) => y0 - (v / alto) * ALTO, med = media(s);
      return <g key={s.k} data-p={s.k}><text x={w} y={y0 - ALTO - 14} textAnchor="end" className="mc-v">{dice(s)}{med !== null && !(w < 420 && s.curso?.(i)) && <tspan className="mc-m">{`  ${T.media} ${escrito(s.k, med)}`}</tspan>}</text>
        {ejes.map((q) => <g key={q}><line x1={IZ} x2={w} y1={y(q)} y2={y(q)} className="g-reja" /><text x={0} y={y(q) + 4} className="eje">{m.eje ? m.eje(q) : q}</text></g>)}
        {s.v.map((v, k) => (v && s.fases?.[k] ? <Pila key={cols[k].id} p={s.fases[k]!} x={IZ + k * paso + (paso - an) / 2} an={an} y={y} otra={k !== i} /> : v ? <rect key={cols[k].id} data-n={m.nivel?.(v)} className={`${k === i ? '' : 'otra'}${s.curso?.(k) ? ' curso' : ''}`} x={IZ + k * paso + (paso - an) / 2} y={y(v)} width={an} height={Math.max(1.5, y0 - y(v))} rx={Math.min(4, an / 4)} /> : null))}
        {med !== null && med > 0 && <line x1={IZ} x2={w} y1={y(med)} y2={y(med)} className="mc-med" />}
        {paso > 58 && !s.fases && s.v.map((v, k) => (v && !s.curso?.(k) && y0 - y(v) > 24 ? <text key={cols[k].id} x={IZ + (k + 0.5) * paso} y={y(v) + 18} textAnchor="middle" className="pa-v">{m.tx(v)}</text> : null))}</g>; })}
    {cols.map((c, k) => c.rot && <text key={c.id} x={IZ + (k + 0.5) * paso} y={H + 12} textAnchor="middle" className={k === i ? 'eje m-act' : 'eje'}>{c.rot}</text>)}</svg>}
    {w > 0 && series.map((s, j) => <p key={s.k} className="pi-tt" style={{ top: j * (CAB + ALTO + SEP) + CAB - 31 }}>{s.n}{t.que[s.k] && <Que k={s.k} />}</p>)}</div>
    {conF && <p className="pa-f">{FASES.map((f, j) => <span key={f} data-f={f}><i />{t.cuerpo.fase[f]}{fi && <><b>{t.cuerpo.durF(Math.round(fi[f]))}</b><small>{pcs![j]} %</small></>}</span>)}</p>}</>;
}
function Pila({ p, x, an, y, otra }: { p: Fases; x: number; an: number; y: (v: number) => number; otra: boolean }) {
  let ac = 0; return <g className={otra ? 'otra' : ''}>{PILA.map((f) => { if (!p[f]) return null; const a = y(ac), b = y((ac += p[f])); return <rect key={f} data-f={f} x={x} y={b + 0.75} width={an} height={Math.max(1, a - b - 1.5)} rx={Math.min(3, an / 4)} />; })}</g>;
}
