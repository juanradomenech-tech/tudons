import { Que } from './Duda';
const R = 50, LARGO = Math.PI * R, ARCO = `M10 60A${R} ${R} 0 0 1 110 60`;
export interface Arco {
  k: string; n: string; v: string; u?: string; de: string; mas: (string | [texto: string, que: string])[]; /** Se explica con un «?». */ q?: string;
  /** Lo que se va llenando, de 0 a 1. `raya`: lo habitual. */ f?: number; raya?: number;
  /** Lo que no se llena: dónde cae hoy y la franja habitual. A la izquierda, más bajo; a la derecha, más alto. */ punto?: number; banda?: [number, number]; /** El arco entero en degradado, con el punto encima. */ tonos?: { x: number; c: string }[];
}
const xy = (f: number, r: number): [string, string] => { const a = Math.PI * (1 - Math.max(0, Math.min(1, f))); return [(60 + r * Math.cos(a)).toFixed(1), (60 - r * Math.sin(a)).toFixed(1)]; };
/** Medios arcos sueltos, distintos a propósito de los anillos de Apple, que solo pueden llevar sus datos. */
export const Arcos = ({ l }: { l: Arco[] }) => <ul className="arcos" data-n={l.length}>{l.map((a) => { const p = a.punto === undefined ? null : xy(a.punto, R); return <li key={a.k} data-k={a.k}>
  <svg viewBox="0 0 120 66" aria-hidden="true">{a.tonos && <linearGradient id={`g-${a.k}`} gradientUnits="userSpaceOnUse" x1="10" x2="110" y1="0" y2="0">{a.tonos.map((z) => <stop key={z.x} offset={z.x} style={{ stopColor: `var(--t-${z.c})` }} />)}</linearGradient>}<path d={ARCO} className={a.tonos ? 'td-g' : 'td-f'} style={a.tonos && { stroke: `url(#g-${a.k})` }} />{a.banda && <path d={ARCO} className="td-b" strokeDasharray={`0 ${a.banda[0] * LARGO} ${(a.banda[1] - a.banda[0]) * LARGO} ${LARGO * 2}`} />}{a.f !== undefined && a.f > 0.01 && <path d={ARCO} className="td-v" strokeDasharray={`${Math.min(1, a.f) * LARGO} ${LARGO + 20}`} />}{a.raya !== undefined && <path d={`M${xy(a.raya, 42).join(' ')}L${xy(a.raya, 58).join(' ')}`} className="td-r" />}{p && <circle cx={p[0]} cy={p[1]} r={6.5} className="td-p" />}</svg>
  <b>{a.v}{a.u && <small>{a.u}</small>}</b><span>{a.n}{a.q && <Que k={a.q} />}</span><small>{a.de}</small>{a.mas.length > 0 && <div className="td-m">{a.mas.map((x) => (typeof x === 'string' ? <p key={x}>{x}</p> : <p key={x[1]}>{x[0]}<Que k={x[1]} /></p>))}</div>}</li>; })}</ul>;
const mediana = (l: number[]) => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
export type Lugar = 'bajo' | 'normal' | 'alto';
/** Dónde cae un valor frente a lo habitual en esta persona: la franja es su mediana y un margen y medio a cada lado. Las noches raras no la ensanchan. Mínimo, siete. */
export function franja(v: number, antes: number[], suelo: number): { punto: number; banda: [number, number]; como: Lugar } | null {
  if (antes.length < 7) return null; const m = mediana(antes), an = Math.max(suelo, 1.4826 * mediana(antes.map((x) => Math.abs(x - m)))), z = (v - m) / an;
  return { punto: Math.max(0.03, Math.min(0.97, 0.5 + z / 9)), banda: [0.5 - 1.5 / 9, 0.5 + 1.5 / 9], como: z < -1.5 ? 'bajo' : z > 1.5 ? 'alto' : 'normal' };
}
