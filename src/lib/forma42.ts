import type { Carga } from './forma';
import { diaLocal } from './formato';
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
