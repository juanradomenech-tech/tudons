import { diaLocal } from './formato';
import { diasOrdenados, type DatosWhoop } from './whoop';
/** Un día: con qué recuperación se levantó y cuánto esfuerzo hizo después. `va`: el día no ha terminado. */
export interface DiaEq { dia: string; rec?: number; esf?: number; va?: boolean }
/** Los últimos `n` días hasta hoy, del más antiguo al más nuevo, con hueco donde no hay dato. El ciclo de WHOOP es del día en que uno se despierta. */
export function equilibrio(w: DatosWhoop, hoy: string, n: number): DiaEq[] {
  const m = new Map<string, DiaEq>(); for (const d of diasOrdenados(w)) { const t = d.s?.fin ?? d.c!.ini!, dia = diaLocal(t / 1000); if (m.has(dia) || (d.r?.p === undefined && d.c?.esf === undefined)) continue; m.set(dia, { dia, rec: d.r?.p, esf: d.c?.esf, ...(d.c?.fin ? {} : { va: true }) }); }
  const h = Date.parse(`${hoy}T12:00Z`); return Array.from({ length: n }, (_, k) => { const dia = new Date(h - (n - 1 - k) * 864e5).toISOString().slice(0, 10); return m.get(dia) ?? { dia }; });
}
/** El día de más esfuerzo de los que ya tienen mañana siguiente, y cómo amaneció. Con menos de cuatro parejas no se dice nada. */
export function trasElFuerte(l: DiaEq[]): { dia: string; esf: number; rec: number; otras: number } | null {
  const p = l.slice(1).flatMap((x, i) => (l[i].esf !== undefined && !l[i].va && x.rec !== undefined ? [{ dia: l[i].dia, esf: l[i].esf!, rec: x.rec }] : [])); if (p.length < 4) return null;
  const a = p.reduce((m, x) => (x.esf > m.esf ? x : m)), o = p.filter((x) => x !== a); return { ...a, otras: o.reduce((s, x) => s + x.rec, 0) / o.length };
}
