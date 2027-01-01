import type { Carga, Nivel } from './forma';
import { diaLocal } from './formato';
import type { Hoy, Tipo } from './pico';
import { diaDe, diasOrdenados, type DatosWhoop } from './whoop';
const DIA = 864e5, MIN = 6e4;
const mediana = (l: number[]) => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
const a5 = (x: number) => Math.round(x / 5) * 5;

export interface Recomienda { tipo: Tipo; carga: number; /** Minutos en bici, de menos a más; null si no hay que salir. */ min: [number, number] | null; /** Esfuerzo del día en WHOOP que dejan sus días parecidos. */ esf: [number, number] | null }
/** Puntos de carga por hora a cada ritmo: el cuadrado de la intensidad. */
const HORA = { suave: 42, fondo: 56 } as const, PARTE: Record<Nivel, number> = { afloja: 0.35, calma: 0.55, normal: 0.9, aprieta: 1.15 };
/** Esfuerzo de WHOOP en los días con una carga en bici parecida: la mitad central de los 8 más cercanos de los últimos 120 días. */
export function esfuerzoDe(carga: number, cs: Carga[], w: DatosWhoop | null | undefined, ahora: number): [number, number] | null {
  if (!w) return null; const v = new Map<object, number>(); for (const c of cs) { const d = diaDe(w, { inicio: c.t / 1000 }); if (d) v.set(d, (v.get(d) ?? 0) + c.v); }
  const l = diasOrdenados(w).filter((d) => d.c!.fin && d.c!.esf !== undefined && d.c!.ini! > ahora - 120 * DIA).map((d) => ({ e: d.c!.esf!, x: Math.abs((v.get(d) ?? 0) - carga) })).filter((q) => q.x <= Math.max(20, carga * 0.35)).sort((a, b) => a.x - b.x).slice(0, 8).map((q) => q.e).sort((a, b) => a - b);
  return l.length >= 5 ? [l[Math.floor((l.length - 1) * 0.25)], l[Math.ceil((l.length - 1) * 0.75)]] : null;
}
/** Qué hacer hoy en bici. Con un plan, lo que dice el plan, ya recortado por cómo estás; sin él, una parte de su día normal en bici de las últimas 4 semanas. */
export function recomienda({ cs, w, nivel, plan, faltan, ahora }: { cs: Carga[]; w: DatosWhoop | null | undefined; nivel: Nivel; plan: Hoy | null; /** Días hasta el próximo evento. */ faltan: number | null; ahora: number }): Recomienda | null {
  const fin = (tipo: Tipo, carga: number, m: number): Recomienda => ({ tipo, carga, min: m > 0 ? [Math.max(20, a5(m * 0.85)), Math.max(30, a5(m * 1.15))] : null, esf: esfuerzoDe(carga, cs, w, ahora) });
  if (faltan === 0) return { tipo: 'evento', carga: 0, min: null, esf: null }; if (plan) return fin(plan.tipo, plan.carga, plan.min);
  const m = new Map<string, number>(); for (const c of cs) if (c.t > ahora - 28 * DIA && diaLocal(c.t / 1000) !== diaLocal(ahora / 1000)) { const d = diaLocal(c.t / 1000); m.set(d, (m.get(d) ?? 0) + c.v); }
  const l = [...m.values()].filter((x) => x >= 15); if (l.length < 4) return null;
  // La víspera de un evento, suave aunque el cuerpo esté bien.
  const n: Nivel = faltan === 1 && nivel !== 'afloja' ? 'calma' : nivel, tipo = n === 'afloja' || n === 'calma' ? 'suave' : 'fondo', carga = Math.round(mediana(l) * PARTE[n]); return fin(tipo, carga, (carga / HORA[tipo]) * 60);
}

export interface Noche { /** Hora a la que despertarse, en milisegundos. */ arriba: number; /** Hora a la que acostarse para dormir lo que necesita. */ cama: number; necesita: number; /** Ya no da tiempo: minutos que dormiría acostándose ahora. */ quedan: number | null; /** Se madruga por el evento de mañana. */ evento: boolean }
/** De 21:00 a 3:00. La hora de levantarse es la suya de siempre (aparte, los fines de semana), o dos horas y media antes de la salida si mañana hay evento. */
export function noche(w: DatosWhoop | null | undefined, ahora: number, salida: number | null = null, desde = 21): Noche | null {
  const h = new Date(ahora).getHours(); if (!w || (h >= 3 && h < desde)) return null;
  const l = diasOrdenados(w).filter((d) => d.s?.fin && d.s.fin <= ahora && d.s.fin > ahora - 28 * DIA && d.s.dur), m = new Date(ahora); if (h >= desde) m.setDate(m.getDate() + 1); m.setHours(0, 0, 0, 0);
  const finde = (x: number) => [0, 6].includes(new Date(x).getDay()), hora = (x: number) => { const d = new Date(x); return d.getHours() * 60 + d.getMinutes(); }, todas = l.map((d) => d.s!.fin!).filter((x) => hora(x) >= 180 && hora(x) < 780), igual = todas.filter((x) => finde(x) === finde(m.getTime()));
  if (todas.length < 5) return null; const suya = m.getTime() + a5(mediana((igual.length >= 4 ? igual : todas).map(hora))) * MIN, antes = salida !== null && salida > m.getTime() && salida < m.getTime() + DIA ? salida - 150 * MIN : Infinity, arriba = Math.min(suya, antes);
  const u = l[0], nec = u && ahora - u.s!.fin! < 1.5 * DIA && u.s!.nec ? u.s!.nec : mediana(l.map((d) => d.s!.dur!)), ef = l.map((d) => d.s!.ef).filter((x): x is number => !!x && x > 50), rinde = Math.min(0.97, (ef.length >= 5 ? mediana(ef) : 90) / 100);
  const cama = arriba - a5(nec / rinde) * MIN, quedan = Math.round(((arriba - ahora) / MIN) * rinde); return { arriba, cama, necesita: nec, quedan: cama < ahora + 10 * MIN ? Math.max(0, quedan) : null, evento: antes < suya };
}
