import { diaLocal } from './formato';
import { mesesEntre } from './mesDatos';
import type { Salida } from './salidas';
export const DUR = [60, 300, 1200, 3600] as const;
export type Dur = (typeof DUR)[number];
export interface Mejor { w: number; s: Salida }
export interface MesPotencia { mes: string; n: number; v: Record<Dur, Mejor | null> }
/** Los mejores vatios medios de cada mes, de una salida a otra. Los meses sin potenciómetro quedan vacíos. */
export function mejoresMes(ss: Salida[], hoy: string): MesPotencia[] {
  const con = ss.filter((s) => !s.ejemplo && DUR.some((d) => s.resumen.mejores[d] > 0)); if (!con.length) return [];
  const m = new Map(mesesEntre(diaLocal(Math.min(...con.map((s) => s.inicio))).slice(0, 7), hoy.slice(0, 7)).map((mes): [string, MesPotencia] => [mes, { mes, n: 0, v: { 60: null, 300: null, 1200: null, 3600: null } }]));
  for (const s of con) { const q = m.get(diaLocal(s.inicio).slice(0, 7)); if (!q) continue; q.n++; for (const d of DUR) { const w = s.resumen.mejores[d]; if (w > 0 && w > (q.v[d]?.w ?? 0)) q.v[d] = { w, s }; } }
  return [...m.values()];
}
/** Escala redonda alrededor de los datos, sin pegarlos a los bordes. */
export function escala(l: number[]): number[] { const lo = Math.min(...l), hi = Math.max(...l), p = [10, 20, 25, 50, 100, 200].find((x) => (hi - lo) / x <= 2.5) ?? 400, a = Math.floor((lo - p * 0.15) / p) * p, b = Math.ceil((hi + p * 0.15) / p) * p; return Array.from({ length: Math.round((b - a) / p) + 1 }, (_, i) => a + i * p).filter((x) => x >= 0); }
