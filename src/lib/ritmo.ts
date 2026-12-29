import { buscarPuertos, distanciaM, enKm, recorridoDe, type Puerto, type Recorrido } from '@tudons/core';
import type { Evento } from './eventos';
import { iguales } from './previo';
import { leerSeries, type Salida } from './salidas';
/**
 * A cuántos vatios ir en cada parte de un recorrido.
 *
 * Física habitual del ciclismo (Martin 1998): peso, rodadura y aire. La resistencia al aire no se mide: se despeja con las salidas de cada uno, así que lleva
 * dentro las curvas, los frenazos y el tráfico. En grupo, si ya ha hecho el mismo recorrido, el aire sale de aquel día; si no, se resta un 45 %.
 * Lo que se puede sostener se mide en vatios medios. Manda lo que esa persona ya ha hecho tantas horas; si no hay nada, tabla orientativa de las guías de entrenamiento.
 * El 29-12-2026 la primera versión le decía a Juanra que 4:23 h en Millars era imposible, cuando ya lo había hecho en marzo en 4:24: el FTP del perfil se quedaba corto y el tope no dejaba mandar a lo hecho.
 */
const G = 9.81, CRR = 0.004, RENDE = 0.97, BICI = 7.5, PASO = 0.1, AIRE = 0.3, TOPE = 52, NADA = 0.02;
export const GRUPO = 0.55;
export interface Tramo { km: number; largo: number; /** En tanto por uno. */ p: number; ro: number }
export function tramos(r: Recorrido): Tramo[] { const n = Math.max(1, Math.round(r.distanciaKm / PASO)), l = r.distanciaKm / n; return Array.from({ length: n }, (_, i) => { const a = enKm(r, i * l).ele ?? 0, b = enKm(r, (i + 1) * l).ele ?? 0; return { km: i * l, largo: l * 1000, p: Math.max(-0.15, Math.min(0.18, (b - a) / (l * 1000))), ro: 1.2 * Math.exp(-(a + b) / 2 / 8500) }; }); }
export interface Bici { /** Con bici, bidones y ropa. */ masa: number; /** Resistencia al aire (CdA, en m²). */ aire: number; /** Bajando no se pasa de aquí, en km/h. */ tope: number }
/** Velocidad estable, en m/s, para unos vatios. */
export function velocidad(w: number, t: Tramo, b: Bici): number {
  const max = b.tope / 3.6, k = 0.5 * t.ro * b.aire , m = b.masa * G * (t.p + CRR), f = (v: number) => v * (m + k * v * v) - w * RENDE; if (f(max) <= 0) return max; let a = 0.8, c = max; for (let i = 0; i < 18; i++) { const x = (a + c) / 2; if (f(x) < 0) a = x; else c = x; } return (a + c) / 2;
}
/** Subiendo se aprieta algo más y bajando se afloja: es donde cada vatio ahorra más tiempo. En bajadas del 6 % o más, no se pedalea. */
export const reparte = (p: number) => (p >= 0 ? 1 + 2.5 * Math.min(p, 0.08) : Math.max(0, 1 + 16 * p));
export interface Ruta { seg: number; /** Media y normalizada, en vatios. */ media: number; norm: number; llano: number; /** Segundos al empezar cada tramo, y al final. */ en: number[]; w: number[] }
export function rueda(ts: Tramo[], llano: number, b: Bici, tope = Infinity): Ruta {
  let s = 0, e = 0, c = 0; const en = [0], w: number[] = []; for (const t of ts) { const x = Math.min(tope, llano * reparte(t.p)), d = t.largo / velocidad(x, t, b); s += d; e += x * d; c += x ** 4 * d; en.push(s); w.push(x); } return { seg: s, media: e / s, norm: (c / s) ** 0.25, llano, en, w };
}
const busca = (f: (x: number) => boolean, a: number, b: number, n = 16) => { for (let i = 0; i < n; i++) { const x = (a + b) / 2; if (f(x)) b = x; else a = x; } return (a + b) / 2; };
const TABLA: [h: number, x: number][] = [[1, 0.97], [1.5, 0.91], [2.5, 0.86], [3.5, 0.81], [4.5, 0.77], [6, 0.72], [9, 0.66], [14, 0.6]];
/** Qué parte del FTP se suele aguantar tantas horas, en potencia normalizada. */
export function tabla(h: number): number { const i = TABLA.findIndex(([a]) => a >= h); if (i === 0) return TABLA[0][1]; if (i < 0) return TABLA[TABLA.length - 1][1]; const [a, x] = TABLA[i - 1], [b, y] = TABLA[i]; return x + ((y - x) * (h - a)) / (b - a); }
/** Lo que alguien ha sostenido: horas, vatios medios y normalizados, y cuándo. */
export interface Hecho { h: number; w: number; n?: number; t: number }
export interface Aguante { w: number; /** La salida que lo demuestra; null si sale de la tabla. */ de: Hecho | null }
/** Vatios medios que se aguantan tantas horas. En un ritmo bien repartido, la media es un 5 % menor que la normalizada. */
export function aguanta(h: number, ftp: number, hechos: Hecho[] = []): Aguante { const t = (tabla(h) * ftp) / 1.05, m = hechos.filter((q) => q.h >= h * 0.95).reduce<Hecho | null>((a, q) => (!a || q.w > a.w ? q : a), null); return m && m.w > t ? { w: m.w, de: m } : { w: t, de: null }; }
export interface PuertoRitmo { puerto: Puerto; w: number; seg: number; fin: number }
export interface Ritmo { ruta: Ruta; puertos: PuertoRitmo[]; aguanta: Aguante }
/** Qué parte de lo que uno aguanta tantas horas. A «fuerte» se llega casi vacío; a «suave», entero. */
export const ESFUERZO = { suave: 0.72, medio: 0.85, fuerte: 0.97 } as const;
export type Esfuerzo = keyof typeof ESFUERZO;
export interface DatoRitmo { r: Recorrido; ftp: number; bici: Bici; hechos?: Hecho[]; objetivoSeg?: number | null }
/** `posible`: al ritmo que se aguanta. `objetivo`: el que hace falta para el tiempo elegido; null si no hay, o si no hay vatios que lleguen. */
export function planRitmo({ r, ftp, bici, hechos = [], objetivoSeg = null }: DatoRitmo): { posible: Ritmo; objetivo: Ritmo | null; imposible: boolean; tope: number; /** Al esfuerzo elegido, salga el tiempo que salga. */ a: (e: Esfuerzo) => Ritmo } {
  const ts = tramos(r), pu = buscarPuertos(r), tope = Math.max(ftp, ...hechos.filter((q) => q.h >= 2).map((q) => (q.n ?? q.w) * 1.1)) * 1.05, va = (x: number) => rueda(ts, x, bici, tope);
  const monta = (ruta: Ruta): Ritmo => { const seg = (km: number) => { const x = Math.min(ts.length, (km / r.distanciaKm) * ts.length), i = Math.min(ts.length - 1, Math.floor(x)); return ruta.en[i] + (ruta.en[i + 1] - ruta.en[i]) * (x - i); };
    return { ruta, aguanta: aguanta(ruta.seg / 3600, ftp, hechos), puertos: pu.map((p) => { const a = seg(p.iniKm), z = seg(p.finKm); let e = 0, d = 0; ts.forEach((t, i) => { if (t.km + t.largo / 2000 >= p.iniKm && t.km + t.largo / 2000 <= p.finKm) { const s = ruta.en[i + 1] - ruta.en[i]; e += ruta.w[i] * s; d += s; } }); return { puerto: p, w: d ? e / d : 0, seg: z - a, fin: z }; }) }; };
  const al = (k: number) => monta(va(busca((x) => { const q = va(x); return q.media > k * aguanta(q.seg / 3600, ftp, hechos).w; }, ftp * 0.2, tope))), posible = al(1), a = (e: Esfuerzo) => al(ESFUERZO[e]);
  if (!objetivoSeg) return { posible, objetivo: null, imposible: false, tope, a }; if (va(tope * 1.4).seg > objetivoSeg) return { posible, objetivo: null, imposible: true, tope, a };
  return { posible, objetivo: monta(va(busca((x) => va(x).seg < objetivoSeg, ftp * 0.15, tope * 1.4))), imposible: false, tope, a };
}
export interface Ajuste { bici: Bici; /** Salidas que han servido. */ n: number; /** Error medio al calcular el tiempo de cada una con lo aprendido de las demás, en tanto por uno. */ error: number | null }
const mediana = (l: number[]) => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };
/** Vatios medios, repartidos como en el plan, que dan un tiempo con una resistencia al aire. */
const conMedia = (ts: Tramo[], w: number, b: Bici) => rueda(ts, busca((x) => rueda(ts, x, b).media > w, 20, 500, 11), b);
/** Despeja la resistencia al aire con sus salidas: la que hace que los vatios que llevó den el tiempo que tardó. */
export function ajustar(l: { r: Recorrido; w: number; seg: number }[], kg: number, tope = TOPE): Ajuste {
  const masa = kg + BICI, fijo = { masa, aire: AIRE, tope }, v = l.flatMap((s) => { const ts = tramos(s.r), t = (aire: number) => conMedia(ts, s.w, { masa, aire, tope }).seg; if (t(NADA) > s.seg || t(1) < s.seg) return []; return [{ ts, ...s, aire: busca((a) => t(a) > s.seg, NADA, 1, 10) }]; });
  if (v.length < 3) return { bici: fijo, n: v.length, error: null };
  const error = v.reduce((q, s, i) => q + Math.abs(conMedia(s.ts, s.w, { ...fijo, aire: mediana(v.filter((_, j) => j !== i).map((x) => x.aire)) }).seg / s.seg - 1), 0) / v.length;
  return { bici: { ...fijo, aire: mediana(v.map((x) => x.aire)) }, n: v.length, error };
}
/** Las doce salidas más largas del último medio año con vatios, altitud y al menos una hora. */
export async function aprender(ss: Salida[], kg: number, ahora = Date.now()): Promise<Ajuste> {
  const l = ss.filter((s) => !s.ejemplo && s.inicio * 1000 > ahora - 183 * 864e5 && s.resumen.wMedia > 60 && s.resumen.marcha >= 3600 && s.resumen.desnivel !== null).sort((a, b) => b.resumen.marcha - a.resumen.marcha).slice(0, 12), d: { r: Recorrido; w: number; seg: number }[] = [], topes: number[] = [];
  for (const s of l) { try { const x = await leerSeries(s), r = recorridoDe(x)?.r; if (!r || !r.ele.length) continue; d.push({ r, w: s.resumen.wMedia, seg: s.resumen.marcha }); const v = x.vel.filter((q) => q > 5).sort((a, b) => a - b); if (v.length > 600) topes.push(v[Math.floor(v.length * 0.98)]); } catch { /* sin series no sirve */ } await new Promise((f) => setTimeout(f, 0)); }
  return ajustar(d, kg, topes.length >= 3 ? Math.max(38, Math.min(65, mediana(topes))) : TOPE);
}
const sirve = (s: Salida, ahora: number) => !s.ejemplo && s.inicio * 1000 > ahora - 365 * 864e5 && s.resumen.wMedia > 60;
/** Lo que ya ha sostenido en salidas de una hora o más del último año. */
export const sostenido = (ss: Salida[], ahora = Date.now()): Hecho[] => ss.filter((s) => sirve(s, ahora) && s.resumen.marcha >= 3600).map((s) => ({ h: s.resumen.marcha / 3600, w: s.resumen.wMedia, ...(s.resumen.wNorm > 0 ? { n: s.resumen.wNorm } : {}), t: s.inicio }));
export interface Edicion { t: number; seg: number; media: number; norm: number; /** Resistencia al aire de aquel día. */ aire: number | null; /** Lo que hizo en cada puerto, por el km en que empieza en el evento. */ puertos: Map<number, { w: number; seg: number }> }
/** Su mejor vez en este mismo recorrido, con vatios. */
export function edicion(ev: Pick<Evento, 'recorrido'>, ss: Salida[], b: Bici, ahora = Date.now()): Edicion | null {
  const s = iguales(ev, ss, ahora).filter((x) => sirve(x, ahora)).sort((x, y) => x.resumen.marcha - y.resumen.marcha)[0]; if (!s) return null; const ts = tramos(ev.recorrido), seg = s.resumen.marcha * (ev.recorrido.distanciaKm / s.resumen.distanciaKm), t = (aire: number) => conMedia(ts, s.resumen.wMedia, { ...b, aire }).seg;
  return { t: s.inicio, seg, media: s.resumen.wMedia, norm: s.resumen.wNorm, aire: t(NADA) > seg || t(1) < seg ? null : busca((a) => t(a) > seg, NADA, 1, 11), puertos: new Map(buscarPuertos(ev.recorrido).flatMap((p) => { const a = enKm(ev.recorrido, p.iniKm), z = enKm(ev.recorrido, p.finKm), q = s.resumen.puertos?.find((x) => x.w > 0 && Math.abs(x.longitudKm / p.longitudKm - 1) < 0.15 && distanciaM(...x.fin, z.lat, z.lon) < 400 && distanciaM(...x.ini, a.lat, a.lon) < 900); return q ? [[p.iniKm, { w: q.w, seg: q.seg }] as const] : []; })) };
}
/** Una salida que un FTP así no permitiría: una hora seguida por encima (`hora`), o muchas horas muy cerca. */
export function ftpCorto(ss: Salida[], ftp: number, ahora = Date.now()): { t: number; seg: number; w: number; hora: boolean } | null {
  const h = ss.filter((s) => sirve(s, ahora) && (s.resumen.mejores?.[3600] ?? 0) > ftp * 1.02).sort((a, b) => b.resumen.mejores[3600] - a.resumen.mejores[3600])[0]; if (h) return { t: h.inicio, seg: 3600, w: h.resumen.mejores[3600], hora: true };
  const l = ss.filter((s) => sirve(s, ahora) && s.resumen.wNorm > 0 && s.resumen.marcha >= 5400 && s.resumen.wNorm / ftp > tabla(s.resumen.marcha / 3600) + 0.1).sort((a, b) => b.resumen.wNorm / tabla(b.resumen.marcha / 3600) - a.resumen.wNorm / tabla(a.resumen.marcha / 3600)); return l.length ? { t: l[0].inicio, seg: l[0].resumen.marcha, w: l[0].resumen.wNorm, hora: false } : null;
}
