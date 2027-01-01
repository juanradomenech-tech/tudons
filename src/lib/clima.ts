import type { Evento } from './eventos';
import { aUtc, enKm } from '@tudons/core';
import { diaLocal } from './formato';
import { horas, ocaso, type Hora } from './meteo';
import type { Salida } from './salidas';
/** El tiempo para decidir si se sale y cuándo: qué hace en las horas de la salida, qué preocupa y a qué hora o qué día iría mejor. */
const H = 36e5, DIA = 24 * H, MAX = 9;
export interface Sitio { lat: number; lon: number; ele: number | null }
export type Pega = 'viento' | 'tormenta' | 'nieve' | 'hielo' | 'lluvia' | 'calor' | 'frio';
export interface TiempoDia { dia: string; ini: number; fin: number; min: number; max: number; viento: number; mm: number; pegas: { k: Pega; malo: boolean }[]; /** Cuanto más, peor. */ pena: number; /** Otra hora de ese día claramente mejor. */ mejorHora?: number }
export interface Clima { casa: Hora[] | null; lugar: Sitio | null; evs: Record<string, Hora[]>; /** Viento medio que esta persona no quiere, en km/h. */ limite?: number }
const med = (l: number[]) => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
/** De dónde sale casi siempre: el centro de los comienzos de sus últimas 20 salidas. Redondeado a un kilómetro. */
export function deDonde(ss: Salida[]): Sitio | null { const l = ss.filter((s) => !s.ejemplo && s.trazo?.lat.length).sort((a, b) => b.inicio - a.inicio).slice(0, 20); return l.length ? { lat: Number(med(l.map((s) => s.trazo!.lat[0])).toFixed(2)), lon: Number(med(l.map((s) => s.trazo!.lon[0])).toFixed(2)), ele: null } : null; }
/** A qué hora suele salir, en minutos desde medianoche. Los fines de semana, aparte. */
export function suHora(ss: Salida[], dia: string): number { const finde = (d: Date) => [0, 6].includes(d.getDay()), l = ss.filter((s) => !s.ejemplo).sort((a, b) => b.inicio - a.inicio).slice(0, 60).map((s) => new Date(s.inicio * 1000)), x = l.filter((d) => finde(d) === finde(new Date(`${dia}T12:00`))), u = x.length >= 4 ? x : l; return u.length ? Math.round(med(u.map((d) => d.getHours() * 60 + d.getMinutes())) / 15) * 15 : 540; }
/** Un viento medio de 40 km/h trae rachas bastante más fuertes: sobre una bici ya es peligroso. */
export function pegas(l: Hora[], limite = 40): { k: Pega; malo: boolean }[] {
  const v = Math.max(...l.map((h) => h.viento)), mm = Math.max(...l.map((h) => h.mm)), a = Math.min(...l.map((h) => h.temp)), b = Math.max(...l.map((h) => h.temp)), r: { k: Pega; malo: boolean }[] = [];
  if (l.some((h) => h.cielo === 'tormenta')) r.push({ k: 'tormenta', malo: true }); if (l.some((h) => h.cielo === 'nieve')) r.push({ k: 'nieve', malo: true }); if (v >= Math.min(28, limite)) r.push({ k: 'viento', malo: v >= limite }); if (mm >= 0.1) r.push({ k: 'lluvia', malo: mm >= 3 }); if (a <= 2) r.push({ k: 'hielo', malo: mm >= 0.1 || a <= -1 }); else if (a <= 6) r.push({ k: 'frio', malo: false }); if (b >= 30) r.push({ k: 'calor', malo: b >= 36 });
  return r.sort((x, y) => Number(y.malo) - Number(x.malo));
}
const entre = (l: Hora[], a: number, b: number) => l.filter((h) => h.t >= a - H / 2 && h.t <= b + H / 2), suma = (l: Hora[], a: number, b: number, lim?: number) => { const q = entre(l, a, b); if (!q.length || a < l[0].t - 3 * H || b > l[l.length - 1].t + 3 * H) return null; const p = pegas(q, lim); return { q, p, pena: p.reduce((x, y) => x + (y.malo ? 10 : 3), 0) + Math.max(0, Math.max(...q.map((h) => h.viento)) - 15) / 5 }; };
/** El tiempo entre dos horas. null si la previsión no llega. */
export function tiempoDe(l: Hora[] | null | undefined, dia: string, ini: number, minutos: number, sitio: Sitio | null, ahora: number, fijo = false, lim?: number): TiempoDia | null {
  if (!l?.length) return null; const fin = ini + minutos * 6e4, x = suma(l, ini, fin, lim); if (!x) return null; const r: TiempoDia = { dia, ini, fin, min: Math.min(...x.q.map((h) => h.temp)), max: Math.max(...x.q.map((h) => h.temp)), viento: Math.max(...x.q.map((h) => h.viento)), mm: Math.max(...x.q.map((h) => h.mm)), pegas: x.p, pena: x.pena };
  if (!fijo && x.p.length) { const m0 = new Date(`${dia}T00:00`).getTime(), sol = sitio ? ocaso(m0 + 12 * H, sitio.lat, sitio.lon) : null; let mejor: { t: number; pena: number } | null = null; for (let h = 8; h <= 18; h++) { const a = m0 + h * H, b = a + minutos * 6e4; if (a < ahora || (sol !== null && b > sol - H / 2)) continue; const y = suma(l, a, b, lim); if (y && (!mejor || y.pena < mejor.pena - 0.5)) mejor = { t: a, pena: y.pena }; } if (mejor && mejor.pena < x.pena - 2.9 && Math.abs(mejor.t - ini) >= H) r.mejorHora = mejor.t; }
  return r;
}
/** En las horas de un evento, en su sitio. Si tiene un alto, cuenta también su altura: arriba hace más frío. */
export function tiempoEvento(c: Clima | null | undefined, e: Evento, ahora: number, fecha = e.fecha): TiempoDia | null {
  const l = c?.evs[e.id]; if (!l) return null; const ini = aUtc(fecha, e.salida, e.zona), r = tiempoDe(l, fecha, ini, e.objetivoMin ?? (e.recorrido.distanciaKm / 22) * 60, null, ahora, true, c.limite); if (!r || !e.recorrido.ele.length) return r;
  const sube = Math.max(...e.recorrido.ele) - e.recorrido.ele[0]; if (sube > 150) { const f = (sube * 6.5) / 1000, q = entre(l, r.ini, r.fin), p = pegas([...q, ...q.map((h) => ({ ...h, temp: Math.min(h.temp, h.temp - f) }))], c.limite); return { ...r, min: r.min - f, pegas: p, pena: r.pena + p.filter((x) => !r.pegas.some((y) => y.k === x.k)).reduce((a, x) => a + (x.malo ? 10 : 3), 0) }; } return r;
}
export const malo = (t: TiempoDia | null | undefined) => !!t?.pegas.some((p) => p.malo);
/** El de casa, un día cualquiera, a su hora. Si hoy ya ha pasado, desde dentro de media hora; de noche, nada. */
export function tiempoCasa(c: Clima | null | undefined, ss: Salida[], dia: string, minutos: number, ahora: number): TiempoDia | null {
  if (!c?.casa || !c.lugar) return null; let ini = new Date(`${dia}T00:00`).getTime() + suHora(ss, dia) * 6e4; if (ini < ahora) { if (diaLocal(ahora / 1000) !== dia) return null; ini = ahora + H / 2; const sol = ocaso(ahora, c.lugar.lat, c.lugar.lon); if (sol !== null && ini > sol) return null; } return tiempoDe(c.casa, dia, ini, minutos, c.lugar, ahora, false, c.limite);
}
/** Pide la previsión de donde sale siempre y la de sus próximos eventos. Lo que falle se queda sin dato. */
export async function traeClima(ss: Salida[], evs: Evento[], ahora: number): Promise<Clima> {
  const lugar = deDonde(ss), c: Clima = { casa: null, lugar, evs: {} }, l = evs.filter((e) => !e.ejemplo && aUtc(e.fecha, e.salida, e.zona) - ahora < MAX * DIA && e.recorrido.lat.length).slice(0, 2);
  await Promise.all([lugar && horas(lugar).then((x) => { c.casa = x; }, () => {}), ...l.map((e) => { const p = enKm(e.recorrido, 0); return horas(p).then((x) => { c.evs[e.id] = x; }, () => {}); })]); return c;
}
