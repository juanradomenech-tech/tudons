import { enKm, pendienteEn, repartirTiempo, type Actividad, type Recorrido, type Series } from '@tudons/core';
import { crearEjemplos } from './ejemplos';
import { anadir } from './salidas';

/** Salida inventada sobre un recorrido inventado. Siempre se rotula como ejemplo. */
function inventar(r: Recorrido, seg: number, inicio: number, nivel: number): Actividad {
  const s: Series = { t: [], lat: [], lon: [], alt: [], km: [], vel: [], fc: [], w: [], cad: [], temp: [] }, tiempo = repartirTiempo(r, seg);
  let km = 0, fc = 95, w = 120, rz = 7;
  const azar = () => { rz = (rz * 16807) % 2147483647; return rz / 2147483647 - 0.5; };
  for (let x = 0; x <= seg; x++) {
    while (km < r.distanciaKm && tiempo(km) < x) km += 0.004;
    const p = enKm(r, Math.min(km, r.distanciaKm)), g = pendienteEn(r, Math.min(km, r.distanciaKm), 0.3) ?? 0;
    const objetivo = Math.max(0, nivel * (g > 1.5 ? 1.08 + g * 0.012 : g < -2 ? 0.25 : 0.8));
    w += (objetivo * (1 + azar() * 0.7) - w) * 0.25; fc += (88 + (w / nivel) * 66 + (x / seg) * 9 - fc) * 0.018;
    s.t.push(x); s.lat.push(p.lat); s.lon.push(p.lon); s.alt.push(p.ele!); s.km.push(Math.min(km, r.distanciaKm)); s.vel.push(NaN);
    s.fc.push(Math.round(fc)); s.w.push(Math.round(w)); s.cad.push(w < 40 ? 0 : Math.round(86 - Math.max(0, g) * 1.4 + azar() * 6)); s.temp.push(17);
  }
  for (let i = 0; i < s.t.length; i++) { const a = Math.max(0, i - 4), b = Math.min(s.t.length - 1, i + 4); s.vel[i] = ((s.km[b] - s.km[a]) / (b - a)) * 3600; }
  return { series: s, grabacion: { inicio, duracion: seg, formato: 'fit', archivo: 'ejemplo.fit', marca: null, dispositivo: null, deporte: 'cycling', nombre: null, propio: {}, tiene: { gps: true, alt: true, fc: true, w: true, cad: true } } };
}
export async function ponerSalidasEjemplo() {
  const r = crearEjemplos()[0].recorrido, hoy = new Date(); hoy.setHours(8, 30, 0, 0);
  const antes = (d: number) => hoy.getTime() / 1000 - d * 86400;
  await anadir(inventar(r, 5.1 * 3600, antes(16), 205), 'ejemplo-1', null, { nombre: 'Reconocimiento de las Torcaces' });
  await anadir(inventar(r, 4.8 * 3600, antes(2), 218), 'ejemplo-2', null, { nombre: 'Torcaces, segunda vez' });
}
