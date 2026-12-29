import { buscarPuertos, distanciaM, enKm, repartirTiempo } from '@tudons/core';
import type { Evento } from './eventos';
import type { Salida } from './salidas';
/** Lo que dicen tus salidas del último año sobre un evento que viene. Todo en segundos en marcha. */
const ANIO = 365 * 86400, MIN = 3, media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
export interface Marca { n: number; media: number; mejor: number }
const marca = (l: number[]): Marca | null => (l.length < MIN ? null : { n: l.length, media: media(l), mejor: Math.min(...l) });
/** Salidas del último año por el mismo sitio y de largo parecido. */
export function iguales(ev: Pick<Evento, 'recorrido'>, ss: Salida[], ahora: number): Salida[] {
  const r = ev.recorrido, d = r.distanciaKm, pts = [0.02, 0.25, 0.5, 0.75].map((x) => enKm(r, x * d)), cerca = (s: Salida, p: { lat: number; lon: number }) => s.trazo!.lat.some((y, i) => Math.abs(y - p.lat) < 0.006 && distanciaM(y, s.trazo!.lon[i], p.lat, p.lon) < 500);
  return ss.filter((s) => !s.ejemplo && s.trazo && s.inicio > ahora / 1000 - ANIO && s.resumen.marcha > 0 && Math.abs(s.resumen.distanciaKm / d - 1) < 0.12 && pts.every((p) => cerca(s, p)));
}
/** Sus tiempos en esas salidas, llevados a los kilómetros del evento. */
export const parecidas = (ev: Pick<Evento, 'recorrido'>, ss: Salida[], ahora: number): Marca | null => marca(iguales(ev, ss, ahora).map((s) => s.resumen.marcha * (ev.recorrido.distanciaKm / s.resumen.distanciaKm)));
export interface Subida extends Marca { iniKm: number; finKm: number; plan: number | null }
/** Los dos puertos más largos del evento que has subido al menos tres veces este año. Vale aunque empieces a contar algo antes o después. */
export function subidas(ev: Pick<Evento, 'recorrido' | 'objetivoMin'>, ss: Salida[], ahora: number): Subida[] {
  const r = ev.recorrido, tiempo = ev.objetivoMin ? repartirTiempo(r, ev.objetivoMin * 60) : null, hechas = ss.filter((s) => !s.ejemplo && s.inicio > ahora / 1000 - ANIO);
  return buscarPuertos(r).flatMap((p): Subida[] => {
    const a = enKm(r, p.iniKm), b = enKm(r, p.finKm), m = marca(hechas.flatMap((s) => { const q = s.resumen.puertos.filter((x) => x.seg > 0 && Math.abs(x.longitudKm / p.longitudKm - 1) < 0.12 && distanciaM(...x.fin, b.lat, b.lon) < 400 && distanciaM(...x.ini, a.lat, a.lon) < 1200).map((x) => x.seg * (p.longitudKm / x.longitudKm)); return q.length ? [Math.min(...q)] : []; }));
    return m ? [{ ...m, iniKm: p.iniKm, finKm: p.finKm, plan: tiempo ? tiempo(p.finKm) - tiempo(p.iniKm) : null }] : [];
  }).sort((x, y) => y.finKm - y.iniKm - (x.finKm - x.iniKm)).slice(0, 2);
}
export type Reto = 'comodo' | 'media' | 'exigente' | 'record';
export const reto = (obj: number, m: Marca): Reto => (obj < m.mejor * 0.995 ? 'record' : obj < m.media * 0.97 ? 'exigente' : obj <= m.media * 1.03 ? 'media' : 'comodo');
