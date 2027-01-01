import { aUtc, enKm, repartirTiempo, type Recorrido } from '@tudons/core';
import type { Evento } from './eventos';
/**
 * Previsión del instituto meteorológico noruego (MET Norway, CC BY 4.0: hay que citarlo). Permite uso comercial.
 * Sus normas: coordenadas con 4 decimales como mucho, sin cabeceras propias desde el navegador y no repetir antes de la hora de `Expires`.
 * Con muchos usuarios piden pasar por un servidor propio.
 */
const API = 'https://api.met.no/weatherapi/locationforecast/2.0/complete', DIA = 864e5, RITMO = 22;
export type Cielo = 'sol' | 'claros' | 'nubes' | 'niebla' | 'lluvia' | 'tormenta' | 'nieve';
export interface Hora { t: number; temp: number; viento: number; /** De dónde viene, en grados. */ de: number; cielo: Cielo; /** Milímetros por hora. */ mm: number; noche?: boolean; /** Índice ultravioleta con cielo despejado. Solo viene los primeros dos días y medio. */ uv?: number }
export type Sitio = 'salida' | 'alto' | 'meta';
export interface Paso { sitio: Sitio; km: number; t: number; lat: number; lon: number; ele: number | null }
export const cieloDe = (s: string): Cielo => (/thunder/.test(s) ? 'tormenta' : /snow|sleet/.test(s) ? 'nieve' : /rain/.test(s) ? 'lluvia' : /fog/.test(s) ? 'niebla' : /clearsky|fair/.test(s) ? 'sol' : /partly/.test(s) ? 'claros' : 'nubes');

/** Salida, punto más alto (si está lejos de los extremos) y meta, con la hora a la que se pasa. */
export function pasosMeteo(ev: Pick<Evento, 'fecha' | 'salida' | 'zona' | 'objetivoMin' | 'recorrido'>): Paso[] {
  const r = ev.recorrido, t0 = aUtc(ev.fecha, ev.salida, ev.zona), f = repartirTiempo(r, ev.objetivoMin ? ev.objetivoMin * 60 : (r.distanciaKm / RITMO) * 3600), en = (sitio: Sitio, km: number): Paso => ({ sitio, km, t: t0 + f(km) * 1000, ...enKm(r, km) }), l = [en('salida', 0)];
  if (r.ele.length) { let k = 0; r.ele.forEach((e, i) => { if (e > r.ele[k]) k = i; }); const km = r.km[k], e = r.ele[k]; if (km > 1 && km < r.distanciaKm - 1 && e - Math.max(r.ele[0], r.ele[r.ele.length - 1]) > 50) l.push(en('alto', km)); }
  return [...l, en('meta', r.distanciaKm)];
}
interface Bruto { properties?: { timeseries?: { time: string; data: { instant: { details: { air_temperature?: number; ultraviolet_index_clear_sky?: number; wind_speed?: number; wind_from_direction?: number } } } & Partial<Record<'next_1_hours' | 'next_6_hours', { summary?: { symbol_code?: string }; details?: { precipitation_amount?: number } }>> }[] } }
export function leerPrevision(j: Bruto): Hora[] {
  return (j.properties?.timeseries ?? []).flatMap((x) => { const d = x.data.instant.details, u = x.data.next_1_hours, s = x.data.next_6_hours, q = u ?? s; return d.air_temperature === undefined || !q ? [] : [{ t: Date.parse(x.time), temp: d.air_temperature, viento: (d.wind_speed ?? 0) * 3.6, de: d.wind_from_direction ?? 0, cielo: cieloDe(q.summary?.symbol_code ?? ''), ...(/_night/.test(q.summary?.symbol_code ?? '') ? { noche: true } : {}), mm: (q.details?.precipitation_amount ?? 0) / (u ? 1 : 6), ...(d.ultraviolet_index_clear_sky === undefined ? {} : { uv: d.ultraviolet_index_clear_sky }) }]; });
}
/** La hora más cercana. Más allá del final de la previsión, nada. */
export const enHora = (l: Hora[], t: number): Hora | null => { const h = l.reduce<Hora | null>((m, x) => (!m || Math.abs(x.t - t) < Math.abs(m.t - t) ? x : m), null); return h && Math.abs(h.t - t) <= 3.1 * 36e5 ? h : null; };

export type Lado = 'cara' | 'favor' | 'lado';
/** Cómo pega el viento entre dos kilómetros, con la media de cada tramo. `giro`: hacia dónde empuja, en grados desde la marcha y en el sentido del reloj (0, a favor; 180, de cara). */
export function empuje(r: Recorrido, a: number, b: number, de: number): { lado: Lado; giro: number } {
  const n = Math.max(1, Math.round((b - a) / 0.25)), G = Math.PI / 180; let x = 0, y = 0, tot = 0;
  for (let i = 0; i < n; i++) { const p = enKm(r, a + ((b - a) * i) / n), q = enKm(r, a + ((b - a) * (i + 1)) / n), dy = q.lat - p.lat, dx = (q.lon - p.lon) * Math.cos(p.lat * G), d = Math.hypot(dx, dy), g = (de + 180) * G - Math.atan2(dx, dy); x += d * Math.cos(g); y += d * Math.sin(g); tot += d; }
  const m = tot ? x / tot : 0; return { lado: m < -0.35 ? 'cara' : m > 0.35 ? 'favor' : 'lado', giro: (Math.atan2(y, x) / G + 360) % 360 };
}
export const lado = (r: Recorrido, a: number, b: number, de: number): Lado => empuje(r, a, b, de).lado;
/** Sensación térmica con viento (fórmula habitual, solo vale con 10 °C o menos). */
export const sensacion = (temp: number, kmh: number) => (temp > 10 || kmh < 5 ? temp : 13.12 + 0.6215 * temp - 11.37 * kmh ** 0.16 + 0.3965 * temp * kmh ** 0.16);
/** Puesta de sol, con un margen de un par de minutos. null si ese día no se pone. */
export function ocaso(t: number, lat: number, lon: number): number | null {
  const rad = Math.PI / 180, n = Math.round(t / DIA - 10957.5 + lon / 360), J = n - lon / 360, M = (357.5291 + 0.98560028 * J) % 360, C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad), L = (M + C + 282.9372) % 360, tr = J + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad), dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad)), c = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
  return Math.abs(c) > 1 ? null : (tr + Math.acos(c) / (2 * Math.PI) + 10957.5) * DIA;
}
/** Índice ultravioleta con cielo despejado según la altura del sol (Madronich, 2007, con 300 unidades Dobson de ozono). Para los días a los que no llega el dato de MET Norway. */
export function uvSol(t: number, lat: number, lon: number): number {
  const rad = Math.PI / 180, n = t / DIA - 10957.5, M = (357.5291 + 0.98560028 * n) % 360, C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad), L = (M + C + 282.9372) % 360, dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad)), tr = 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad), h = 2 * Math.PI * (n - tr + lon / 360);
  const c = Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(h); return c > 0 ? 12.5 * c ** 2.42 : 0;
}
export type GradoUv = 'bajo' | 'moderado' | 'alto' | 'muyAlto' | 'extremo';
/** Los tramos de la Organización Mundial de la Salud, sobre el número redondeado. Desde 3 recomienda protegerse. */
export const gradoUv = (v: number): GradoUv => { const x = Math.round(v); return x < 3 ? 'bajo' : x < 6 ? 'moderado' : x < 8 ? 'alto' : x < 11 ? 'muyAlto' : 'extremo'; };
/** El más alto entre dos horas: el dato, o el calculado donde no llega. */
export function uvMax(l: Hora[], s: { lat: number; lon: number }, a: number, b: number): { v: number; t: number } { let m = { v: 0, t: a }; for (let t = a; t <= b; t += 18e5) { const v = entreHoras(l, t)?.uv ?? uvSol(t, s.lat, s.lon); if (v > m.v) m = { v, t }; } return m; }
const memo = new Map<string, Promise<Hora[]>>();
async function trae(lat: number, lon: number, ele: number | null): Promise<Hora[]> {
  const q = new URLSearchParams({ lat: lat.toFixed(3), lon: lon.toFixed(3), ...(ele === null ? {} : { altitude: String(Math.max(0, Math.round(ele / 10) * 10)) }) }).toString(), k = `tudons-meteo-c-${q}`; let ya: { hasta: number; l: Hora[] } | null = null;
  try { ya = JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { /* ilegible */ } if (ya && ya.hasta > Date.now()) return ya.l;
  try {
    const r = await fetch(`${API}?${q}`); if (!r.ok) throw new Error(String(r.status)); const l = leerPrevision(await r.json()), ex = Date.parse(r.headers.get('expires') ?? ''), hasta = Math.max(Date.now() + 10 * 6e4, Number.isFinite(ex) ? ex : Date.now() + 36e5);
    try { for (const x of Object.keys(localStorage)) if (x.startsWith('tudons-meteo-') && x !== k && !((JSON.parse(localStorage.getItem(x) ?? 'null')?.hasta ?? 0) > Date.now() - DIA)) localStorage.removeItem(x); localStorage.setItem(k, JSON.stringify({ hasta, l })); } catch { /* sin espacio */ } return l;
  } catch (e) { if (ya && ya.hasta > Date.now() - DIA) return ya.l; throw e; } // sin conexión vale la de hace unas horas
}
export const horas = (p: { lat: number; lon: number; ele: number | null }): Promise<Hora[]> => { const k = `${p.lat.toFixed(3)},${p.lon.toFixed(3)}`; let q = memo.get(k); if (!q) { q = trae(p.lat, p.lon, p.ele); memo.set(k, q); const f = () => { memo.delete(k); }; q.then(() => setTimeout(f, 6e5), f); } return q; };
/** Previsión en cada paso. null donde todavía no llega. */
export const prevision = (l: Paso[]): Promise<(Hora | null)[]> => Promise.all(l.map(async (p) => enHora(await horas(p), p.t)));

/** El tiempo en un momento de la ruta. */
export interface Media extends Hora { km: number; lado: Lado; giro: number }
/** Entre dos horas de la previsión se reparte la temperatura, el viento y la lluvia; el cielo es el de la hora que empieza. */
export function entreHoras(l: Hora[], t: number): Hora | null {
  const i = l.findIndex((x) => x.t > t); if (i <= 0) return i < 0 && l.length && t === l[l.length - 1].t ? l[l.length - 1] : null; const a = l[i - 1], b = l[i], f = (t - a.t) / (b.t - a.t), m = (x: number, y: number) => x + (y - x) * f, R = Math.PI / 180;
  const vx = m(a.viento * Math.sin(a.de * R), b.viento * Math.sin(b.de * R)), vy = m(a.viento * Math.cos(a.de * R), b.viento * Math.cos(b.de * R)); return { ...a, t, uv: a.uv === undefined || b.uv === undefined ? undefined : m(a.uv, b.uv), temp: m(a.temp, b.temp), viento: m(a.viento, b.viento), de: (Math.atan2(vx, vy) / R + 360) % 360 };
}
type Ev = Pick<Evento, 'fecha' | 'salida' | 'zona' | 'objetivoMin' | 'recorrido'>;
/** Consulta los sitios del recorrido y dice qué tiempo hace en cualquier momento, en el sitio por el que se va. */
async function clima(ev: Ev) {
  const r = ev.recorrido, pasos = pasosMeteo(ev), t0 = pasos[0].t, t1 = pasos[pasos.length - 1].t, D = r.distanciaKm, f = repartirTiempo(r, (t1 - t0) / 1000), n = D > 40 ? Math.min(6, Math.round(D / 25)) : 0;
  const km = (t: number) => { let a = 0, b = D; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (f(m) * 1000 < t - t0) a = m; else b = m; } return b; };
  // En recorridos largos se consultan más sitios; entre ellos manda el más cercano, corregido por la altura (6,5 °C cada 1000 m).
  const sitios = [...pasos.map((p) => ({ km: p.km, lat: p.lat, lon: p.lon, ele: p.ele })), ...Array.from({ length: n }, (_, i) => { const k = ((i + 1) / (n + 1)) * D; return { km: k, ...enKm(r, k) }; })], pr = await Promise.all(sitios.map(horas));
  const dato = (t: number): Media | null => {
    const k = t <= t0 ? 0 : t >= t1 ? D : km(t), j = sitios.reduce((m, s, i) => (Math.abs(s.km - k) < Math.abs(sitios[m].km - k) ? i : m), 0), h = entreHoras(pr[j], t); if (!h) return null; const e0 = enKm(r, k), e = e0.ele, s = sitios[j].ele;
    return { ...h, uv: h.uv ?? uvSol(t, e0.lat, e0.lon), temp: h.temp + (e !== null && s !== null ? ((s - e) * 6.5) / 1000 : 0), km: k, ...empuje(r, Math.max(0, k - 1), Math.min(D, k + 1), h.de) };
  };
  return { t0, t1, dato, cuando: (k: number) => t0 + f(k) * 1000 };
}
/** El índice ultravioleta más alto de la ruta, y cuándo. null si la previsión no llega. */
export async function uvRuta(ev: Ev): Promise<{ v: number; t: number } | null> { const { t0, t1, dato } = await clima(ev); let m: { v: number; t: number } | null = null; for (let t = t0; t <= t1; t += 9e5) { const x = dato(t); if (!x) return null; if (!m || x.uv! > m.v) m = { v: x.uv!, t }; } return m; }
/** Minutos entre un dato y otro en el perfil: media hora, o un cuarto si la salida es corta y solo cabrían dos o tres. */
export const cadaMin = (seg: number) => (seg <= 5400 ? 15 : 30);
/** El tiempo en ruta, contando desde la salida y hasta la meta, para ponerlo debajo del perfil. null si la previsión no llega. */
export async function porZonas(ev: Ev): Promise<{ l: Media[]; cada: number; /** Momento en el que se pasa por un kilómetro. */ cuando: (km: number) => number } | null> {
  const { t0, t1, dato, cuando } = await clima(ev), cada = cadaMin((t1 - t0) / 1000), ts = [t0]; for (let t = t0 + cada * 6e4; t < t1 - cada * 24e3; t += cada * 6e4) ts.push(t); ts.push(t1);
  const l = ts.map(dato); return l.every((x): x is Media => !!x) ? { l, cada, cuando } : null;
}
