import { buscarPuertos, enKm, recorridoDe, type Puerto, type Recorrido } from '@tudons/core';
import { leerSeries, type Salida } from './salidas';
/**
 * A cuántos vatios ir en cada parte de un recorrido.
 *
 * Física habitual del ciclismo (Martin 1998): peso, rodadura y aire. La resistencia al aire no se mide: se despeja con las salidas de cada uno, así que lleva
 * dentro las curvas, los frenazos y el tráfico. En grupo, el aire baja un 35 % (los estudios dan entre el 18 y el 49 %, según el sitio en el grupo).
 * Lo que se puede sostener baja con las horas: tabla orientativa de las guías de entrenamiento, y sube si esa persona ya ha hecho más.
 */
const G = 9.81, CRR = 0.005, RENDE = 0.97, BICI = 9, PASO = 0.1, AIRE = 0.36, TOPE = 52, GRUPO = 0.65;
export interface Tramo { km: number; largo: number; /** En tanto por uno. */ p: number; ro: number }
export function tramos(r: Recorrido): Tramo[] { const n = Math.max(1, Math.round(r.distanciaKm / PASO)), l = r.distanciaKm / n; return Array.from({ length: n }, (_, i) => { const a = enKm(r, i * l).ele ?? 0, b = enKm(r, (i + 1) * l).ele ?? 0; return { km: i * l, largo: l * 1000, p: Math.max(-0.15, Math.min(0.18, (b - a) / (l * 1000))), ro: 1.2 * Math.exp(-(a + b) / 2 / 8500) }; }); }
export interface Bici { /** Con bici, bidones y ropa. */ masa: number; /** Resistencia al aire (CdA, en m²). */ aire: number; /** Bajando no se pasa de aquí, en km/h. */ tope: number }
/** Velocidad estable, en m/s, para unos vatios. */
export function velocidad(w: number, t: Tramo, b: Bici, grupo = false): number {
  const max = b.tope / 3.6, k = 0.5 * t.ro * b.aire * (grupo ? GRUPO : 1), m = b.masa * G * (t.p + CRR), f = (v: number) => v * (m + k * v * v) - w * RENDE; if (f(max) <= 0) return max; let a = 0.8, c = max; for (let i = 0; i < 18; i++) { const x = (a + c) / 2; if (f(x) < 0) a = x; else c = x; } return (a + c) / 2;
}
/** Subiendo se aprieta algo más y bajando se afloja: es donde cada vatio ahorra más tiempo. En bajadas del 6 % o más, no se pedalea. */
export const reparte = (p: number) => (p >= 0 ? 1 + 2.5 * Math.min(p, 0.08) : Math.max(0, 1 + 16 * p));
export interface Ruta { seg: number; /** Media y normalizada, en vatios. */ media: number; norm: number; llano: number; /** Segundos al empezar cada tramo, y al final. */ en: number[]; w: number[] }
export function rueda(ts: Tramo[], llano: number, b: Bici, grupo: boolean, tope = Infinity): Ruta {
  let s = 0, e = 0, c = 0; const en = [0], w: number[] = []; for (const t of ts) { const x = Math.min(tope, llano * reparte(t.p)), d = t.largo / velocidad(x, t, b, grupo); s += d; e += x * d; c += x ** 4 * d; en.push(s); w.push(x); } return { seg: s, media: e / s, norm: (c / s) ** 0.25, llano, en, w };
}
const busca = (f: (x: number) => boolean, a: number, b: number, n = 16) => { for (let i = 0; i < n; i++) { const x = (a + b) / 2; if (f(x)) b = x; else a = x; } return (a + b) / 2; };
const TABLA: [h: number, x: number][] = [[1, 0.97], [1.5, 0.91], [2.5, 0.86], [3.5, 0.81], [4.5, 0.77], [6, 0.72], [9, 0.66], [14, 0.6]];
/** Qué parte del FTP se aguanta tantas horas, en potencia normalizada. */
export function aguanta(h: number, propio: { h: number; x: number }[] = []): number {
  const i = TABLA.findIndex(([a]) => a >= h), t = i === 0 ? TABLA[0][1] : i < 0 ? TABLA[TABLA.length - 1][1] : (() => { const [a, x] = TABLA[i - 1], [b, y] = TABLA[i]; return x + ((y - x) * (h - a)) / (b - a); })();
  return Math.max(t, Math.min(t + 0.06, ...[Math.max(0, ...propio.filter((q) => q.h >= h * 0.9).map((q) => q.x))]));
}
export interface PuertoRitmo { puerto: Puerto; w: number; seg: number; fin: number }
export interface Ritmo { ruta: Ruta; puertos: PuertoRitmo[]; /** Parte del FTP, normalizada, que pide y la que se aguanta. */ pide: number; aguanta: number }
export interface DatoRitmo { r: Recorrido; ftp: number; bici: Bici; grupo: boolean; propio?: { h: number; x: number }[]; objetivoSeg?: number | null }
/** `posible`: al ritmo que se aguanta. `objetivo`: el que hace falta para el tiempo elegido; null si no hay o no hay vatios que lleguen. */
export function planRitmo({ r, ftp, bici, grupo, propio = [], objetivoSeg = null }: DatoRitmo): { posible: Ritmo; objetivo: Ritmo | null; imposible: boolean } {
  const ts = tramos(r), pu = buscarPuertos(r), tope = ftp * 1.05, va = (x: number) => rueda(ts, x, bici, grupo, tope);
  const monta = (ruta: Ruta): Ritmo => { const seg = (km: number) => { const x = Math.min(ts.length, (km / r.distanciaKm) * ts.length), i = Math.min(ts.length - 1, Math.floor(x)); return ruta.en[i] + (ruta.en[i + 1] - ruta.en[i]) * (x - i); };
    return { ruta, pide: ruta.norm / ftp, aguanta: aguanta(ruta.seg / 3600, propio), puertos: pu.map((p) => { const a = seg(p.iniKm), z = seg(p.finKm); let e = 0, d = 0; ts.forEach((t, i) => { if (t.km + t.largo / 2000 >= p.iniKm && t.km + t.largo / 2000 <= p.finKm) { const s = ruta.en[i + 1] - ruta.en[i]; e += ruta.w[i] * s; d += s; } }); return { puerto: p, w: d ? e / d : 0, seg: z - a, fin: z }; }) }; };
  const posible = monta(va(busca((x) => { const q = va(x); return q.norm / ftp > aguanta(q.seg / 3600, propio); }, ftp * 0.3, ftp * 1.1)));
  if (!objetivoSeg) return { posible, objetivo: null, imposible: false }; if (va(ftp * 1.4).seg > objetivoSeg) return { posible, objetivo: null, imposible: true };
  return { posible, objetivo: monta(va(busca((x) => va(x).seg < objetivoSeg, ftp * 0.15, ftp * 1.4))), imposible: false };
}
export interface Ajuste { bici: Bici; /** Salidas que han servido. */ n: number; /** Error medio al calcular el tiempo de cada una con lo aprendido de las demás, en tanto por uno. */ error: number | null }
const mediana = (l: number[]) => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
/** Vatios medios, repartidos como en el plan, que dan un tiempo con una resistencia al aire. */
const conMedia = (ts: Tramo[], w: number, b: Bici) => rueda(ts, busca((x) => rueda(ts, x, b, false).media > w, 20, 500, 11), b, false);
/** Despeja la resistencia al aire con sus salidas: la que hace que los vatios que llevó den el tiempo que tardó. */
export function ajustar(l: { r: Recorrido; w: number; seg: number }[], kg: number, tope = TOPE): Ajuste {
  const masa = kg + BICI, fijo = { masa, aire: AIRE, tope }, v = l.flatMap((s) => { const ts = tramos(s.r), t = (aire: number) => conMedia(ts, s.w, { masa, aire, tope }).seg; if (t(0.12) > s.seg || t(1) < s.seg) return []; return [{ ts, ...s, aire: busca((a) => t(a) > s.seg, 0.12, 1, 10) }]; });
  if (v.length < 3) return { bici: fijo, n: v.length, error: null };
  const error = v.reduce((q, s, i) => q + Math.abs(conMedia(s.ts, s.w, { ...fijo, aire: mediana(v.filter((_, j) => j !== i).map((x) => x.aire)) }).seg / s.seg - 1), 0) / v.length;
  return { bici: { ...fijo, aire: mediana(v.map((x) => x.aire)) }, n: v.length, error };
}
/** Las ocho salidas más largas del último medio año con vatios, altitud y al menos una hora. */
export async function aprender(ss: Salida[], kg: number, ahora = Date.now()): Promise<Ajuste> {
  const l = ss.filter((s) => !s.ejemplo && s.inicio * 1000 > ahora - 183 * 864e5 && s.resumen.wMedia > 60 && s.resumen.marcha >= 3600 && s.resumen.desnivel !== null).sort((a, b) => b.resumen.marcha - a.resumen.marcha).slice(0, 8), d: { r: Recorrido; w: number; seg: number }[] = [], topes: number[] = [];
  for (const s of l) { try { const x = await leerSeries(s), r = recorridoDe(x)?.r; if (!r || !r.ele.length) continue; d.push({ r, w: s.resumen.wMedia, seg: s.resumen.marcha }); const v = x.vel.filter((q) => q > 5).sort((a, b) => a - b); if (v.length > 600) topes.push(v[Math.floor(v.length * 0.98)]); } catch { /* sin series no sirve */ } await new Promise((f) => setTimeout(f, 0)); }
  return ajustar(d, kg, topes.length >= 3 ? Math.max(38, Math.min(65, mediana(topes))) : TOPE);
}
/** Lo que ya ha sostenido en salidas de una hora o más del último año. */
export const sostenido = (ss: Salida[], ftp: number, ahora = Date.now()) => ss.filter((s) => !s.ejemplo && s.inicio * 1000 > ahora - 365 * 864e5 && s.resumen.wNorm > 0 && s.resumen.marcha >= 3600).map((s) => ({ h: s.resumen.marcha / 3600, x: s.resumen.wNorm / ftp }));
