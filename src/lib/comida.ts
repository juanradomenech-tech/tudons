import { conAgua, enKm, repartirTiempo, type Ciclista } from '@tudons/core';
import type { Evento } from './eventos';
/**
 * Qué comer y beber antes, durante y después de un evento.
 *
 * Hidratos: guía AND/DC/ACSM 2016 (carga de 10-12 g/kg al día en pruebas de más de 90 min; 1-4 g/kg entre 1 y 4 h antes; 30-60 g/h, y hasta 90 a partir
 * de 2,5 h) e ISSN 2017 (8-12 g/kg). Para aficionados se usa la parte baja de la carga. Por encima de 90 g/h no hay pruebas claras de que rinda más (Wilson 2025).
 * Bebida: 400-800 ml/h, guiada por la sed: beber de más es peligroso (hiponatremia). Sodio: 460-690 mg por litro (ACSM).
 */
export interface Ajustes { /** Hidratos por hora que ya toma sin molestias. */ tol: number; bidon: number; suda: 'poco' | 'normal' | 'mucho'; /** Hidratos también en el bidón. */ bebida: boolean }
export const AJUSTES: Ajustes = { tol: 60, bidon: 500, suda: 'normal', bebida: true }, TOMA = 25, RITMO = 22;
export const ajustes = (yo: Ciclista | null | undefined): Ajustes => ({ ...AJUSTES, ...(yo?.come ?? {}) });
const a5 = (x: number) => Math.round(x / 5) * 5, a10 = (x: number) => Math.round(x / 10) * 10, a50 = (x: number) => Math.round(x / 50) * 50, lim = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** Hidratos por hora que pide una duración, sin mirar lo que cada uno tolera. */
export const idealPorHora = (h: number) => (h < 1.25 ? 0 : a5(h < 2.5 ? 30 + ((h - 1.25) / 1.25) * 30 : Math.min(90, 60 + ((h - 2.5) / 2.5) * 30)));
/** Bebida por hora. Con calor y mucho sudor, más, pero nunca por encima de 800 ml: pasarse es peor que quedarse corto. */
export function bebidaHora(temp: number, suda: Ajustes['suda'], kg: number | null): number { const b = temp < 10 ? 400 : temp < 20 ? 500 : temp < 27 ? 600 : 700; return lim(a50((b + (suda === 'mucho' ? 100 : suda === 'poco' ? -100 : 0)) * lim((kg ?? 70) / 70, 0.8, 1.1)), 300, 800); }
type Ev = Pick<Evento, 'fecha' | 'salida' | 'modalidad' | 'objetivoMin' | 'recorrido' | 'puntos'>;
export const horasDe = (ev: Pick<Evento, 'objetivoMin' | 'recorrido'>) => (ev.objetivoMin ? ev.objetivoMin / 60 : ev.recorrido.distanciaKm / RITMO);
export interface Dia { /** Días que faltan para el evento. */ faltan: number; /** Gramos de hidratos por kilo de peso. */ gkg: [number, number] }
/** Los días de carga. Por debajo de 90 minutos no hace falta ninguno. */
export function carga(ev: Pick<Evento, 'objetivoMin' | 'recorrido' | 'modalidad'>): Dia[] { const h = horasDe(ev); if (h < 1.5) return []; if (ev.modalidad === 'entrenamiento') return [{ faltan: 1, gkg: [6, 7] }]; return h < 2.5 ? [{ faltan: 1, gkg: [7, 8] }] : [{ faltan: 2, gkg: [8, 10] }, { faltan: 1, gkg: [8, 10] }]; }
export const gramos = (gkg: [number, number], kg: number): [number, number] => [a10(gkg[0] * kg), a10(gkg[1] * kg)];
export type Que = 'platano' | 'barrita' | 'gel';
export interface Toma { seg: number; km: number; g: number; que: Que }
export interface Sorbo { seg: number; km: number; ml: number }
export interface Relleno { id: string; nombre: string; km: number; seg: number; ml: number }
export interface Plan {
  h: number; temp: number; ideal: number; gh: number; mlh: number; /** Sodio por litro y por hora. */ nal: number; nah: number; /** Hidratos por litro de bebida. */ gl: number;
  previa: { horas: number; min: number; gkg: number; g: number | null; ml: number | null }; justo: boolean; tomas: Toma[]; /** Un trago cada cuarto de hora. */ sorbos: Sorbo[]; bidones: number; rellenos: Relleno[]; /** Tramo sin agua en el que lo que se lleva no llega. */ seco: { a: number; b: number; ml: number } | null;
  litros: number; polvo: number; sodio: number; total: number; luego: { g: number | null; prot: number | null } | null;
}
export function planComida(ev: Ev, kg: number | null, temp: number, a: Ajustes): Plan {
  const h = horasDe(ev), seg = h * 3600, r = ev.recorrido, D = r.distanciaKm, ideal = idealPorHora(h), gh = Math.min(ideal, a.tol), mlh = bebidaHora(temp, a.suda, kg), sales = h >= 1.25 || temp >= 27;
  const nal = sales ? { poco: 460, normal: 575, mucho: 690 }[a.suda] : 0, gl = a.bebida && gh ? Math.min(60, (gh / mlh) * 1000) : 0, comer = gh - (gl * mlh) / 1000, f = repartirTiempo(r, seg);
  const kmEn = (s: number) => { let x = 0, y = D; for (let i = 0; i < 30; i++) { const m = (x + y) / 2; if (f(m) < s) x = m; else y = m; } return (x + y) / 2; }, pend = (km: number) => (r.ele.length ? ((enKm(r, Math.min(D, km + 0.3)).ele! - enKm(r, km).ele!) / Math.max(1, Math.min(0.3, D - km) * 1000)) * 100 : 0);
  // Las tomas van repartidas; cada una se mueve unos minutos para no caer bajando ni en lo más duro de una subida.
  const n = comer < 8 ? 0 : Math.max(1, Math.round((comer * h) / TOMA)), ini = 25 * 60, fin = seg - 15 * 60, tomas: Toma[] = [];
  const coloca = (s0: number, hueco: number) => { let mejor = s0, peor = Infinity; for (let m = -6; m <= 6; m++) { const s = s0 + m * 60; if (s < 10 * 60 || s > seg - 5 * 60 || Math.abs(m * 60) > hueco * 0.3) continue; const p = pend(kmEn(s)), q = (p < -3 ? 2 : p > 6 ? 1.2 : 0) + Math.abs(m) * 0.08; if (q < peor) { peor = q; mejor = s; } } return mejor; };
  for (let i = 0; i < n; i++) { const s0 = n === 1 ? seg / 2 : ini + ((fin - ini) * i) / (n - 1), hueco = n === 1 ? 1e9 : (fin - ini) / (n - 1);     const s = coloca(s0, hueco), km = kmEn(s), solido = s < seg * 0.6 && pend(km) < 4; tomas.push({ seg: s, km, g: TOMA, que: !solido ? 'gel' : tomas.filter((x) => x.que !== 'gel').length % 2 ? 'barrita' : 'platano' }); }
  const sorbos: Sorbo[] = []; for (let s0 = 15 * 60; s0 <= seg - 8 * 60; s0 += 15 * 60) { const s = coloca(s0, 15 * 60); sorbos.push({ seg: s, km: kmEn(s), ml: Math.round(mlh / 20) * 5 }); }
  // Bidones: se rellena solo donde hace falta para llegar al siguiente sitio con agua.
  const total = mlh * h, bidones = total <= a.bidon * 1.1 ? 1 : 2, cabe = bidones * a.bidon, sitios = [...ev.puntos].filter((p) => conAgua(p) && p.km > 0.5 && p.km < D - 0.5).sort((x, y) => x.km - y.km), gasta = (x: number, y: number) => ((f(y) - f(x)) / 3600) * mlh;
  let vol = cabe, ya = 0, seco: Plan['seco'] = null; const rellenos: Relleno[] = [];
  const mira = (x: number, y: number) => { const g = gasta(x, y); if (g > vol + 100 && (!seco || g - vol > seco.ml)) seco = { a: x, b: y, ml: a50(g - vol) }; vol = Math.max(0, vol - g); };
  sitios.forEach((p, i) => { mira(ya, p.km); ya = p.km; const sig = sitios[i + 1]?.km ?? D; if (gh > 0 && gasta(p.km, sig) > vol - 100 && cabe - vol >= 100) { rellenos.push({ id: p.id, nombre: p.sitio ? `${p.nombre} (${p.sitio})` : p.nombre, km: p.km, seg: f(p.km), ml: a50(cabe - vol) }); vol = cabe; } }); mira(ya, D);
  const [hh, mm] = ev.salida.split(':').map(Number), sale = hh * 60 + mm, antes = sale < 8.5 * 60 ? 2 : 3, gkg = h < 1.25 ? 1 : antes === 2 ? 1.5 : h < 2.5 ? 2 : 2.5;
  return { h, temp, ideal, gh, mlh, nal, nah: a10((nal * mlh) / 1000), gl, previa: { horas: antes, min: sale - antes * 60, gkg, g: kg ? a5(gkg * kg) : null, ml: kg ? a50(6 * kg) : null }, justo: h >= 1.25, tomas, sorbos, bidones, rellenos, seco,
    litros: total / 1000, polvo: a5((gl * total) / 1000), sodio: a50((nal * total) / 1000), total: a5((gl * total) / 1000 + n * TOMA), luego: h >= 1.5 ? { g: kg ? a5(kg) : null, prot: kg ? a5(0.3 * kg) : null } : null };
}
const num = (d: string) => Math.round(Date.parse(`${d}T00:00Z`) / 864e5);
/** Lo que toca comer un día porque viene un evento: carga los días de antes, o el propio día. */
export function comidaDelDia(evs: Evento[], dia: string): { ev: Evento; gkg: [number, number] | null } | null {
  const l = evs.filter((e) => !e.ejemplo && e.fecha >= dia).sort((x, y) => x.fecha.localeCompare(y.fecha)), hoy = l.find((e) => e.fecha === dia); if (hoy) return { ev: hoy, gkg: null };
  for (const ev of l) { const c = carga(ev).find((x) => x.faltan === num(ev.fecha) - num(dia)); if (c) return { ev, gkg: c.gkg }; } return null;
}
