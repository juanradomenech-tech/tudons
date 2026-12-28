import { diaLocal } from './formato';
import type { Salida } from './salidas';
export type MedidaAnio = 'km' | 'h' | 'm';
export interface Anio { a: number; /** Acumulado al final de cada día, con el 29 de febrero siempre en su sitio. */ v: Record<MedidaAnio, number[]>; n: number }
/** Posición de un día en un año de 366, para que las mismas fechas coincidan entre años. */
export const posDia = (iso: string) => Math.round((Date.parse(`2024${iso.slice(4)}T00:00Z`) - Date.parse('2024-01-01T00:00Z')) / 864e5);
export const diaPos = (i: number) => new Date(Date.parse('2024-01-01T12:00Z') + i * 864e5);
/** Kilómetros, horas y desnivel acumulados de cada año, del más nuevo al más antiguo. El año en curso acaba hoy. */
export function porAnios(ss: Salida[], hoy: string): Anio[] {
  const m = new Map<number, Anio>(), pon = (x: number) => (Number.isFinite(x) ? x : 0);
  for (const s of ss) { if (s.ejemplo) continue; const d = diaLocal(s.inicio), a = Number(d.slice(0, 4)), i = posDia(d); let q = m.get(a); if (!q) m.set(a, (q = { a, n: 0, v: { km: new Array(366).fill(0), h: new Array(366).fill(0), m: new Array(366).fill(0) } })); q.n++; q.v.km[i] += pon(s.resumen.distanciaKm); q.v.h[i] += pon(s.resumen.marcha) / 3600; q.v.m[i] += pon(s.resumen.desnivel ?? 0); }
  for (const q of m.values()) for (const k of ['km', 'h', 'm'] as const) { let ac = 0; q.v[k] = q.v[k].map((x) => (ac += x)); if (q.a === Number(hoy.slice(0, 4))) q.v[k] = q.v[k].slice(0, posDia(hoy) + 1); }
  return [...m.values()].sort((x, y) => y.a - x.a);
}
