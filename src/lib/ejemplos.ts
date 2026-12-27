import { crearRecorrido, type PuntoGeo } from '@tudons/core';
import type { Evento } from './eventos';

/** Recorridos inventados: no corresponden a ninguna marcha ni a carreteras reales. */
type Cota = [km: number, alt: number];
function altitud(cotas: Cota[], km: number) {
  let i = 0; while (i < cotas.length - 2 && cotas[i + 1][0] < km) i++;
  const [a, za] = cotas[i], [b, zb] = cotas[i + 1], x = Math.max(0, Math.min(1, (km - a) / (b - a)));
  const suave = x * 0.75 + (x * x * (3 - 2 * x)) * 0.25;
  return za + (zb - za) * suave + 5 * Math.sin(km * 2.1) + 3 * Math.sin(km * 5.3 + 1);
}
const LAT = 40.6, LON = -1.1, ky = 111.195, kx = ky * Math.cos((LAT * Math.PI) / 180);
function trazar(xy: (f: number) => [number, number], total: number, cotas: Cota[]): PuntoGeo[] {
  const N = 6000, p = Array.from({ length: N + 1 }, (_, i) => xy(i / N));
  let largo = 0; const ac = [0];
  for (let i = 1; i <= N; i++) ac.push((largo += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])));
  const k = total / largo;
  return p.map(([x, y], i) => ({ lat: LAT + ((y - p[0][1]) * k) / ky, lon: LON + ((x - p[0][0]) * k) / kx, ele: altitud(cotas, ac[i] * k) }));
}
function proximoDomingo(dias: number) {
  const d = new Date(Date.now() + dias * 86400000); d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7));
  return d.toISOString().slice(0, 10);
}

export function crearEjemplos(): Evento[] {
  const bucle = trazar((f) => {
    const a = f * 2 * Math.PI, r = 10 + 2.6 * Math.sin(2 * a + 0.6) + 1.7 * Math.sin(3 * a) + 0.5 * Math.sin(11 * a) + 0.22 * Math.sin(37 * a) + 0.1 * Math.sin(83 * a);
    return [r * Math.sin(a) * 1.35, r * Math.cos(a)];
  }, 118.4, [[0, 310], [14, 350], [23.5, 905], [36, 480], [47, 520], [61, 1240], [66, 1190], [82, 560], [90, 540], [96.5, 960], [112, 330], [118.4, 310]]);
  const media = (f: number): [number, number] => [f * 14 + 1.3 * Math.sin(f * 9), 3.2 * Math.sin(f * 5) + 0.5 * Math.sin(f * 31)];
  const idaVuelta = trazar((f) => media(f <= 0.5 ? f * 2 : (1 - f) * 2), 41.6, [[0, 620], [7, 660], [20.8, 1510], [34.6, 660], [41.6, 620]]);
  const zona = 'Europe/Madrid';
  return [
    { id: 'ejemplo-torcaces', ejemplo: true, nombre: 'Marcha de las Torcaces', fecha: proximoDomingo(60), salida: '08:30', zona, modalidad: 'marcha', objetivoMin: 300, recorrido: crearRecorrido(bucle), puntos: [
      { id: 'a1', km: 23.5, tipo: 'avituallamiento', nombre: 'Collado del Enebro' },
      { id: 'a2', km: 36, tipo: 'animar', nombre: 'Plaza del Molino' },
      { id: 'a3', km: 61, tipo: 'avituallamiento', nombre: 'Alto de la Torcaz', corte: '12:00' },
      { id: 'a4', km: 90, tipo: 'corte', nombre: 'Puente Viejo', corte: '12:45' },
      { id: 'a5', km: 96.5, tipo: 'control', nombre: 'Ermita Blanca' } ] },
    { id: 'ejemplo-nido', ejemplo: true, nombre: 'Subida al Nido', fecha: proximoDomingo(130), salida: '10:00', zona, modalidad: 'competicion', objetivoMin: null, recorrido: crearRecorrido(idaVuelta), puntos: [
      { id: 'b1', km: 20.8, tipo: 'avituallamiento', nombre: 'Refugio del Nido' } ] },
  ];
}
