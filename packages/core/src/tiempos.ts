import { enKm } from './recorrido';
import type { PuntoRecorrido, Recorrido } from './tipos';

/** Cuánto cuesta un tramo respecto al llano. Subir penaliza mucho; bajar ayuda, con un límite. */
export function factorPendiente(p: number): number {
  if (p >= 0) return 1 + 0.26 * Math.min(p, 20);
  return Math.max(0.62, 1 + 0.08 * p);
}

/** Reparte el tiempo objetivo por el recorrido según la pendiente. Devuelve segundos desde la salida en cada km. */
export function repartirTiempo(r: Recorrido, totalSeg: number): (km: number) => number {
  const paso = 0.1, m = Math.max(1, Math.ceil(r.distanciaKm / paso)), acum = [0];
  for (let i = 1; i <= m; i++) {
    const a = ((i - 1) / m) * r.distanciaKm, b = (i / m) * r.distanciaKm;
    const p = r.ele.length ? ((enKm(r, b).ele! - enKm(r, a).ele!) / ((b - a) * 1000)) * 100 : 0;
    acum.push(acum[i - 1] + factorPendiente(p));
  }
  const total = acum[m];
  return (km) => {
    const x = Math.max(0, Math.min(m, (km / r.distanciaKm) * m)), i = Math.min(m - 1, Math.floor(x));
    return ((acum[i] + (acum[i + 1] - acum[i]) * (x - i)) / total) * totalSeg;
  };
}

export const aSegundos = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 3600 + m * 60; };

/** Hora de paso en la zona del evento. `dia` cuenta los días después de la salida. */
export function horaDePaso(salida: string, segundos: number): { hora: string; dia: number } {
  const t = Math.round((aSegundos(salida) + segundos) / 60);
  const dia = Math.floor(t / 1440), m = t - dia * 1440;
  return { hora: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, dia };
}

/** Segundos desde la salida hasta el corte. Si la hora es anterior a la salida, se entiende el día siguiente. */
export function segundosHastaCorte(salida: string, p: Pick<PuntoRecorrido, 'corte' | 'corteDia'>): number | null {
  if (!p.corte) return null;
  let s = aSegundos(p.corte) - aSegundos(salida) + (p.corteDia ?? 0) * 86400;
  if (p.corteDia === undefined && s < 0) s += 86400;
  return s;
}
