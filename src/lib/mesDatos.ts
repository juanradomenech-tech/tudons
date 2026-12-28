import type { Fase } from '@tudons/core';
import type { Carga } from './forma';
import { diaLocal } from './formato';
import type { Salida } from './salidas';
import type { DiaWhoop } from './whoop';
export type Fases = Record<Fase, number>;
/** Minutos de cada fase, o null si WHOOP no los dio. */
export const fasesDe = (d: DiaWhoop | undefined): Fases | null => { const s = d?.s; return s && (s.prof || s.lig || s.rem) ? { des: s.des ?? 0, rem: s.rem ?? 0, lig: s.lig ?? 0, prof: s.prof ?? 0 } : null; };
export interface DiaDatos { dia: string; carga: number | null; estimada: boolean; esf: number | null; /** El día no ha terminado: el esfuerzo aún sube. */ enCurso: boolean; rec: number | null; sueno: number | null; fases: Fases | null; salidas: Salida[] }
/** Día al que pertenece un ciclo de WHOOP: aquel en que uno se despierta. */
export const diaDeCiclo = (d: DiaWhoop) => (d.s?.fin ? diaLocal(d.s.fin / 1000) : d.c?.ini ? diaLocal(d.c.ini / 1000 + 8 * 3600) : null);
/** Un mes (AAAA-MM) día a día, con la bici y el cuerpo en la misma fecha. Un día ya pasado sin salidas tiene carga 0; uno por venir, null. */
export function mesDatos(l: DiaWhoop[], cs: Carga[], ss: Salida[], mes: string, hoy: string): DiaDatos[] {
  const [a, m] = mes.split('-').map(Number), n = new Date(Date.UTC(a, m, 0)).getUTCDate(), por = new Map<string, DiaWhoop>();
  for (const d of l) { const k = diaDeCiclo(d), y = k && por.get(k); if (k && (!y || (d.s?.dur ?? 0) > (y.s?.dur ?? 0))) por.set(k, d); }
  return Array.from({ length: n }, (_, i) => {
    const dia = `${mes}-${String(i + 1).padStart(2, '0')}`, d = por.get(dia), c = cs.filter((x) => diaLocal(x.t / 1000) === dia);
    return { dia, carga: dia > hoy ? null : c.reduce((q, x) => q + x.v, 0), estimada: c.some((x) => x.estimada), esf: d?.c?.esf ?? null, enCurso: !!d?.c && !d.c.fin, rec: d?.r?.p ?? null, sueno: d?.s?.dur ?? null, fases: fasesDe(d), salidas: ss.filter((s) => diaLocal(s.inicio) === dia) };
  });
}
/** Meses seguidos entre dos, ambos incluidos. */
export function mesesEntre(a: string, b: string): string[] { const r: string[] = []; let [y, m] = a.split('-').map(Number); for (let k = a; k <= b && r.length < 600; ) { r.push(k); if (++m > 12) { m = 1; y++; } k = `${y}-${String(m).padStart(2, '0')}`; } return r; }
