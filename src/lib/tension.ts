import type { Ciclista } from '@tudons/core';
import { guardarCiclista, leerCiclista } from './salidas';
export type Toma = NonNullable<Ciclista['tension']>[number];
/** Un número o un intervalo, como lo enseña WHOOP: «115-121» vale 118. null si no puede ser. */
export function leeTension(x: string): number | null { const m = /^\s*(\d{2,3})(?:\s*[-–a]\s*(\d{2,3}))?\s*$/.exec(x); if (!m) return null; const a = Number(m[1]), b = m[2] ? Number(m[2]) : a, v = Math.round((a + b) / 2); return b >= a && v >= 30 && v <= 260 ? v : null; }
/** Extremos del semicírculo. */
export const ESCALA = { s: [80, 200], d: [40, 120] } as const;
export const enEscala = (k: 's' | 'd', v: number) => Math.max(0.03, Math.min(1, (v - ESCALA[k][0]) / (ESCALA[k][1] - ESCALA[k][0])));
export type Tramo = 'urgente' | 'hta' | 'elevada' | 'buena' | 'baja';
/** Cortes fuera de la consulta (guía ESC 2024): 120/70 y 135/85. El de 180/110 pide repetir y consultar ya. Por debajo de 90/60 se suele llamar baja. */
export const CORTES = { s: { baja: 90, elevada: 120, hta: 135, urgente: 180 }, d: { baja: 60, elevada: 70, hta: 85, urgente: 110 } } as const;
/** Manda la cifra que caiga en el tramo más alto. Si la última medida del día es muy alta, la media no la tapa. Dice dónde cae una lectura, no si alguien tiene hipertensión. */
export function tramo({ s, d, v }: { s: number; d: number; v?: Medida[] }): Tramo { const u = v?.[v.length - 1]; if (u && v.length > 1 && tramo(u) === 'urgente') return 'urgente'; for (const k of ['urgente', 'hta', 'elevada'] as const) if (s >= CORTES.s[k] || d >= CORTES.d[k]) return k; return s < CORTES.s.baja || d < CORTES.d.baja ? 'baja' : 'buena'; }
/** Un hueco por día, hasta `hoy`. Si un día hay dos, vale la del tensiómetro: mide, y la pulsera estima. */
export function diasTension(l: Toma[], hoy: string, n: number): { dia: string; x?: Toma }[] { const h = Date.parse(`${hoy}T12:00Z`); return Array.from({ length: n }, (_, k) => { const dia = new Date(h - (n - 1 - k) * 86400000).toISOString().slice(0, 10), q = l.filter((x) => x.dia === dia); return { dia, x: q.find((x) => x.de === 'brazo') ?? q[0] }; }); }
const red = (l: number[]) => Math.round(l.reduce((a, b) => a + b, 0) / l.length);
export interface ResumenTension { /** Una fila por aparato: la pulsera estima y el tensiómetro mide, así que no se mezclan. */ medias: { de: Toma['de']; n: number; s: number; d: number }[]; alta: Toma; dias: { dia: string; x?: Toma }[]; semanas: boolean }
/** La tensión de un periodo. null si no apuntó ninguna. Con más de 45 días, el gráfico va por semanas, con la media de cada una. */
export function resumenTension(todas: Toma[], a: string, b: string): ResumenTension | null {
  const l = todas.filter((x) => x.dia >= a && x.dia <= b); if (!l.length) return null;
  const n = Math.round((Date.parse(b) - Date.parse(a)) / 86400000) + 1, d = diasTension(l, b, n), semanas = n > 45, g = new Map<string, Toma[]>();
  if (semanas) for (const q of d) { const f = new Date(`${q.dia}T12:00Z`), k = new Date(f.getTime() - ((f.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10); g.set(k, [...(g.get(k) ?? []), ...(q.x ? [q.x] : [])]); }
  return { medias: (['brazo', 'whoop'] as const).flatMap((de) => { const q = l.filter((x) => x.de === de); return q.length ? [{ de, n: q.length, s: red(q.map((x) => x.s)), d: red(q.map((x) => x.d)) }] : []; }), alta: l.reduce((p, x) => (x.s > p.s || (x.s === p.s && x.d > p.d) ? x : p)), semanas, dias: semanas ? [...g].map(([dia, q]) => ({ dia, x: q.length ? { dia, s: red(q.map((x) => x.s)), d: red(q.map((x) => x.d)), de: q[0].de } : undefined })) : d };
}
/** Dónde va cada color en el arco, de 0 a 1 en horizontal. */
export function degradado(k: 's' | 'd'): { x: number; c: 'verde' | 'ambar' | 'rojo' }[] { const C = CORTES[k], x = (v: number) => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, (v - ESCALA[k][0]) / (ESCALA[k][1] - ESCALA[k][0]))))) / 2; return [{ x: x(C.baja), c: 'verde' }, { x: x(C.elevada), c: 'verde' }, { x: x(C.hta), c: 'ambar' }, { x: x((C.hta + C.urgente) / 2), c: 'rojo' }]; }
/** «Mi tensión es 135/85», «presión de 13,5 y 8,5» o «135 de alta y 85 de baja». null si no la dice. */
export function diceTension(q: string): { s: number; d: number } | null {
  if (!/\b(tension|presion)\b/.test(q)) return null; const m = /(\d{1,3}(?:[.,]\d)?)(?: de (?:alta|maxima|sistolica))?\s*(?:\/|-| y | sobre | con | por )\s*(?:de )?(\d{1,3}(?:[.,]\d)?)/.exec(q); if (!m) return null; const n = (x: string) => { const v = Number(x.replace(',', '.')); return Math.round(v < 30 ? v * 10 : v); }, s = n(m[1]), d = n(m[2]); return s >= 60 && s <= 260 && d >= 30 && d < s ? { s, d } : null;
}
export type Medida = NonNullable<Toma['v']>[number];
/** Las de ese día, de la primera a la última. Las apuntadas antes del 1-1-2027 no llevan lista: son una sola. */
export const medidas = (x: Toma): Medida[] => x.v ?? [{ s: x.s, d: x.d }];
const conMedia = (x: Toma, v: Medida[]): Toma => ({ dia: x.dia, de: x.de, s: red(v.map((q) => q.s)), d: red(v.map((q) => q.d)), ...(v.length > 1 || v[0].h ? { v } : {}) });
/** Una entrada al día y por aparato. Con tensiómetro se suman las medidas y vale su media; la estimación de WHOOP es una al día y sustituye. */
export function apuntaMedida(l: Toma[], x: { dia: string; s: number; d: number; de: Toma['de'] }, h?: string): Toma[] { const a = l.find((q) => q.dia === x.dia && q.de === x.de), m: Medida = { s: x.s, d: x.d, ...(h ? { h } : {}) }; return [...l.filter((q) => q !== a), conMedia(x, x.de === 'brazo' && a ? [...medidas(a), m].slice(-20) : [m])].sort((p, q) => (p.dia < q.dia ? -1 : p.dia > q.dia ? 1 : 0)).slice(-400); }
export function quitaMedida(l: Toma[], x: Toma, k: number): Toma[] { return l.flatMap((q) => { if (q.dia !== x.dia || q.de !== x.de) return [q]; const v = medidas(q).filter((_, i) => i !== k); return v.length ? [conMedia(q, v)] : []; }); }
const cambia = async (f: (l: Toma[]) => Toma[]) => { const { mod: _, ...yo } = await leerCiclista(), tension = f(yo.tension ?? []); await guardarCiclista({ ...yo, tension }); return tension; };
/** Devuelve cómo queda el día. */
export const guardarTension = async (x: { dia: string; s: number; d: number; de: Toma['de'] }) => (await cambia((l) => apuntaMedida(l, x, new Date().toTimeString().slice(0, 5)))).find((q) => q.dia === x.dia && q.de === x.de)!;
export const quitarTension = (x: Toma, k: number) => cambia((l) => quitaMedida(l, x, k));
/** Lo habitual, sin la última y solo con el mismo aparato: la pulsera estima y el tensiómetro mide. Mínimo 7. `l`: de la más nueva a la más antigua. */
export function sueleTension(l: Toma[]): { s: number; d: number } | null { const q = l.slice(1).filter((x) => x.de === l[0].de).slice(0, 30); return q.length < 7 ? null : { s: q.reduce((a, x) => a + x.s, 0) / q.length, d: q.reduce((a, x) => a + x.d, 0) / q.length }; }
