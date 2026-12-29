import type { Carga } from './forma';
import { diaLocal } from './formato';
import { diasOrdenados, type DatosWhoop, type DiaWhoop } from './whoop';
/** Forma (42 días), fatiga (7 días) y frescura, a partir de la carga de cada día. Es el modelo habitual en ciclismo. */
export interface DiaForma { dia: string; carga: number; forma: number; fatiga: number; /** Con lo que se llega a ese día: forma menos fatiga de la víspera. */ frescura: number; previsto: boolean }
const num = (d: string) => Math.round(Date.parse(`${d}T00:00Z`) / 864e5), iso = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10);
export function curva(cs: Carga[], hoy: string, hasta?: string): DiaForma[] {
  if (!cs.length) return []; const m = new Map<string, number>(); for (const c of cs) { const d = diaLocal(c.t / 1000); m.set(d, (m.get(d) ?? 0) + c.v); }
  const a = num([...m.keys()].sort()[0]), z = num(hoy); let h = 0; for (let k = z - 28; k < z; k++) h += m.get(iso(k)) ?? 0; const usual = h / 28;
  const r: DiaForma[] = []; let forma = 0, fatiga = 0;
  for (let k = a; k <= Math.max(z, hasta ? num(hasta) : z); k++) { const dia = iso(k), previsto = k > z, carga = previsto ? usual : m.get(dia) ?? 0, frescura = forma - fatiga; forma += (carga - forma) / 42; fatiga += (carga - fatiga) / 7; r.push({ dia, carga, forma, fatiga, frescura, previsto }); }
  return r.slice(42); // las primeras seis semanas solo llenan el modelo
}
export type Frescor = 'fresco' | 'normal' | 'cargado' | 'muy';
export const frescor = (x: number): Frescor => (x > 5 ? 'fresco' : x >= -10 ? 'normal' : x >= -30 ? 'cargado' : 'muy');

export type Responde = 'bien' | 'normal' | 'mal';
export interface Cuerpo { /** En márgenes de lo normal: por encima de 0, mejor de lo habitual. */ v: number; como: Responde; vfc?: [number, number]; rep?: [number, number]; sueno?: [number, number] }
const med = (l: number[]) => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
/**
 * Cómo responde el cuerpo cada mañana, para cruzarlo con la frescura: variabilidad, pulso en reposo y sueño frente a sus 30 noches anteriores (mínimo 10).
 * La recuperación de WHOOP no entra, porque ya sale de esas mismas medidas. La última noche pesa la mitad y las dos de antes, el resto: una noche rara no lo cambia todo.
 */
export function cuerpoDias(w: DatosWhoop | null | undefined): Map<string, Cuerpo> {
  const l = (w ? diasOrdenados(w) : []).map((d) => ({ d, n: num(diaLocal((d.s?.fin ?? d.c!.ini!) / 1000)) })), res = new Map<string, Cuerpo>(), noche = new Map<number, number>(), datos = new Map<number, Omit<Cuerpo, 'v' | 'como'>>();
  l.forEach(({ d, n }, i) => {
    if (noche.has(n)) return; const antes = l.slice(i + 1).filter((x) => n - x.n <= 30 && x.n < n).map((x) => x.d), zs: number[] = [], q: Omit<Cuerpo, 'v' | 'como'> = {};
    const mira = (k: 'vfc' | 'rep' | 'sueno', f: (x: DiaWhoop) => number | undefined, signo: 1 | -1, suelo: number, log = false) => { const v = f(d), b = antes.map(f).filter((x): x is number => !!x && x > 0); if (!v || b.length < 10) return; const g = log ? Math.log : (x: number) => x, m = med(b.map(g)), an = Math.max(suelo, 1.4826 * med(b.map((x) => Math.abs(g(x) - m)))); zs.push(Math.max(-2, Math.min(2, (signo * (g(v) - m)) / an))); q[k] = [v, b.reduce((x, y) => x + y, 0) / b.length]; };
    mira('vfc', (x) => x.r?.vfc, 1, 0.08, true); mira('rep', (x) => x.r?.rep, -1, 1.5); mira('sueno', (x) => x.s?.dur, 1, 30); if (zs.length >= 2) { noche.set(n, zs.reduce((a, b) => a + b, 0) / zs.length); datos.set(n, q); }
  });
  for (const [n, z] of noche) { let s = z * 2, p = 2; for (const k of [1, 2]) { const x = noche.get(n - k); if (x !== undefined) { s += x; p++; } } const v = s / p; res.set(iso(n), { v, como: v >= 0.5 ? 'bien' : v <= -0.7 ? 'mal' : 'normal', ...datos.get(n)! }); }
  return res;
}
/** La carga y el cuerpo juntos. */
export const cruce = (f: Frescor, r: Responde) => `${f}_${r}` as const;
