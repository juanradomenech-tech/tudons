import { enKm } from './recorrido';
import { repartirTiempo } from './tiempos';
import type { Recorrido } from './tipos';

export interface Lectura { seg: number; lat: number; lon: number }
export interface Simulacion {
  lecturas: Lectura[];
  /** Tramos sin cobertura, en segundos desde la salida. */
  cortes: { ini: number; fin: number }[];
  paradas: { km: number; ini: number; fin: number }[];
  duracion: number;
}

/** Azar repetible: la misma semilla da siempre la misma salida. */
function azar(semilla: number) {
  let a = semilla >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Salida simulada: una lectura cada 10 s, ruido de GPS, paradas y un tramo sin cobertura. */
export function simular(r: Recorrido, enMarchaSeg: number, paradasKm: number[] = [], semilla = 7): Simulacion {
  const al = azar(semilla), tiempo = repartirTiempo(r, enMarchaSeg);
  const PARADA = 180;
  const kms = [...paradasKm].filter((k) => k > 0 && k < r.distanciaKm).sort((a, b) => a - b);
  const paradas = kms.map((km, i) => ({ km, ini: tiempo(km) + i * PARADA, fin: tiempo(km) + (i + 1) * PARADA }));
  const duracion = enMarchaSeg + paradas.length * PARADA;
  const cortes = [{ ini: duracion * 0.42, fin: duracion * 0.42 + Math.min(1200, duracion * 0.08) }];

  const kmEnMarcha = (s: number) => {
    let a = 0, b = r.distanciaKm;
    for (let i = 0; i < 30; i++) { const c = (a + b) / 2; if (tiempo(c) < s) a = c; else b = c; }
    return (a + b) / 2;
  };
  const lecturas: Lectura[] = [];
  for (let seg = 0; ; seg = Math.min(seg + 10, duracion)) {
    let s = seg, km: number | null = null;
    for (const p of paradas) {
      if (seg >= p.fin) s -= PARADA;
      else if (seg >= p.ini) { km = p.km; break; }
    }
    const q = enKm(r, km ?? kmEnMarcha(s));
    const ruido = 6 / 111000;
    lecturas.push({ seg, lat: q.lat + (al() - 0.5) * ruido, lon: q.lon + (al() - 0.5) * ruido });
    if (seg >= duracion) break;
  }
  return { lecturas, cortes, paradas, duracion };
}
