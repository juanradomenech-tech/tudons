import type { Ciclista } from '@tudons/core';
import { guardarCiclista, leerCiclista } from './salidas';
export type Toma = NonNullable<Ciclista['tension']>[number];
/** Un número o un intervalo, como lo enseña WHOOP: «115-121» vale 118. null si no puede ser. */
export function leeTension(x: string): number | null { const m = /^\s*(\d{2,3})(?:\s*[-–a]\s*(\d{2,3}))?\s*$/.exec(x); if (!m) return null; const a = Number(m[1]), b = m[2] ? Number(m[2]) : a, v = Math.round((a + b) / 2); return b >= a && v >= 30 && v <= 260 ? v : null; }
/** Extremos del semicírculo. Son solo los límites del dibujo: no dicen qué es bueno o malo. */
export const ESCALA = { s: [80, 200], d: [40, 120] } as const;
export const enEscala = (k: 's' | 'd', v: number) => Math.max(0.03, Math.min(1, (v - ESCALA[k][0]) / (ESCALA[k][1] - ESCALA[k][0])));
/** «Mi tensión es 135/85», «presión de 13,5 y 8,5» o «135 de alta y 85 de baja». null si no la dice. */
export function diceTension(q: string): { s: number; d: number } | null {
  if (!/\b(tension|presion)\b/.test(q)) return null; const m = /(\d{1,3}(?:[.,]\d)?)(?: de (?:alta|maxima|sistolica))?\s*(?:\/|-| y | sobre | con | por )\s*(?:de )?(\d{1,3}(?:[.,]\d)?)/.exec(q); if (!m) return null; const n = (x: string) => { const v = Number(x.replace(',', '.')); return Math.round(v < 30 ? v * 10 : v); }, s = n(m[1]), d = n(m[2]); return s >= 60 && s <= 260 && d >= 30 && d < s ? { s, d } : null;
}
/** Una al día y por aparato. Se guardan las últimas 400. */
export const guardarTension = async (x: Toma) => { const { mod: _, ...yo } = await leerCiclista(); await guardarCiclista({ ...yo, tension: [...(yo.tension ?? []).filter((q) => q.dia !== x.dia || q.de !== x.de), x].sort((a, b) => (a.dia < b.dia ? -1 : 1)).slice(-400) }); };
export const quitarTension = async (x: Toma) => { const { mod: _, ...yo } = await leerCiclista(); await guardarCiclista({ ...yo, tension: (yo.tension ?? []).filter((q) => q.dia !== x.dia || q.de !== x.de) }); };
/** Lo habitual, sin la última y solo con el mismo aparato: la pulsera estima y el tensiómetro mide. Mínimo 7. `l`: de la más nueva a la más antigua. */
export function sueleTension(l: Toma[]): { s: number; d: number } | null { const q = l.slice(1).filter((x) => x.de === l[0].de).slice(0, 30); return q.length < 7 ? null : { s: q.reduce((a, x) => a + x.s, 0) / q.length, d: q.reduce((a, x) => a + x.d, 0) / q.length }; }
