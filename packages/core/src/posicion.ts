import { proyectarEnSegmento } from './geo';
import type { Recorrido } from './tipos';

export interface Avance { km: number; distanciaM: number; fuera: boolean }
export interface AvancePrevio { km: number; segundos: number; kmh?: number }

const FUERA_M = 80;
const VEL_MAX_KMH = 100;

/**
 * Coloca una posición GPS sobre el recorrido.
 * El avance previo decide en cruces, bucles y tramos de ida y vuelta: se busca solo hasta donde
 * se ha podido llegar y, a igual distancia, gana lo más cercano a lo esperado.
 */
export function situar(r: Recorrido, lat: number, lon: number, previo?: AvancePrevio): Avance {
  const n = r.km.length - 1;
  let desde = 0, hasta = n, esperado: number | null = null;
  if (previo) {
    const alcance = 0.2 + (VEL_MAX_KMH * Math.max(0, previo.segundos)) / 3600;
    desde = Math.max(0, Math.floor(((previo.km - 0.15) / r.distanciaKm) * n));
    hasta = Math.min(n, Math.ceil(((previo.km + alcance) / r.distanciaKm) * n));
    esperado = previo.km + ((previo.kmh ?? 25) * previo.segundos) / 3600;
  }
  let mejor = { km: previo?.km ?? 0, d: Infinity, coste: Infinity };
  for (let i = desde; i < hasta; i++) {
    const { t, d } = proyectarEnSegmento(lat, lon, r.lat[i], r.lon[i], r.lat[i + 1], r.lon[i + 1]);
    const km = r.km[i] + (r.km[i + 1] - r.km[i]) * t;
    // Sin avance previo se prefiere el primer paso; con él, el más cercano a lo esperado.
    const coste = d + (esperado === null ? km * 0.5 : Math.abs(km - esperado) * 20);
    if (coste < mejor.coste) mejor = { km, d, coste };
  }
  const fuera = mejor.d > FUERA_M;
  return { km: fuera && previo ? previo.km : mejor.km, distanciaM: mejor.d, fuera };
}
