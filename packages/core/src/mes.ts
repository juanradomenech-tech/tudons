import type { Fase } from './noche';
/** Una noche resumida, con el día en que uno se despierta. */
export interface NocheDia { dia: string; min: Record<Fase, number> }
export const dormidoDe = (n: NocheDia) => n.min.rem + n.min.lig + n.min.prof;
/** Los días de un mes (AAAA-MM), con su noche o null. Si hay dos el mismo día, vale la más larga. */
export function diasDelMes(l: NocheDia[], mes: string): { dia: string; n: NocheDia | null }[] {
  const [a, m] = mes.split('-').map(Number), tot = new Date(Date.UTC(a, m, 0)).getUTCDate(), por = new Map<string, NocheDia>();
  for (const n of l) { const y = por.get(n.dia); if (n.dia.startsWith(mes) && dormidoDe(n) > 0 && (!y || dormidoDe(n) > dormidoDe(y))) por.set(n.dia, n); }
  return Array.from({ length: tot }, (_, i) => { const dia = `${mes}-${String(i + 1).padStart(2, '0')}`; return { dia, n: por.get(dia) ?? null }; });
}
/** Porcentajes enteros que suman 100. */
export function repartoCien(v: number[]): number[] {
  const t = v.reduce((a, b) => a + b, 0); if (!t) return v.map(() => 0); const x = v.map((y) => (y / t) * 100), r = x.map(Math.floor); let q = 100 - r.reduce((a, b) => a + b, 0);
  for (const i of x.map((_, k) => k).sort((a, b) => x[b] - r[b] - (x[a] - r[a]))) if (q-- > 0) r[i]++; return r;
}
