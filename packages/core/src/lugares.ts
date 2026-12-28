import { proyectarEnSegmento } from './geo';
import type { PuntoRecorrido, Recorrido, TipoPunto } from './tipos';

/** Pueblos, puertos, fuentes y gasolineras de OpenStreetMap junto al recorrido. */
export type ClaseLugar = 'pueblo' | 'puerto' | 'fuente' | 'gasolinera';
export interface Lugar { id: string; clase: ClaseLugar; nombre: string; km: number; tipo: TipoPunto; ele?: number; vuelta?: number }
export interface NodoOsm { id: number; lat: number; lon: number; tags?: Record<string, string> }
/** Metros desde la carretera al punto del mapa. El de un pueblo está en su centro, no en la travesía. */
const RADIO: Record<string, number> = { city: 1500, town: 900, village: 600, hamlet: 300, puerto: 120, fuente: 50, gasolinera: 60 };

/** Pide solo lo que está cerca del trazado, con el trazado simplificado para que la consulta sea corta. */
export function consultaLugares(r: Recorrido): string {
  const n = Math.min(200, Math.max(2, Math.ceil(r.distanciaKm / 0.3))), u = r.km.length - 1;
  const l = Array.from({ length: n + 1 }, (_, i) => { const k = Math.round((i / n) * u); return `${r.lat[k].toFixed(4)},${r.lon[k].toFixed(4)}`; }).join(',');
  return `[out:json][timeout:25];(node[place~"^(city|town|village|hamlet)$"][name](around:1600,${l});node[mountain_pass=yes][name](around:500,${l});node[natural=saddle][name](around:500,${l});node[amenity=drinking_water](around:500,${l});node[amenity=fuel](around:500,${l}););out;`;
}

/** Cada vez que el recorrido pasa junto a un lugar: en una ruta de ida y vuelta, dos. */
export function cruces(r: Recorrido, lat: number, lon: number, radioM: number): number[] {
  const res: number[] = []; let mejor: { km: number; d: number } | null = null, ultimo = -Infinity;
  for (let i = 0; i < r.km.length - 1; i++) {
    const { t, d } = proyectarEnSegmento(lat, lon, r.lat[i], r.lon[i], r.lat[i + 1], r.lon[i + 1]); if (d > radioM) continue;
    const km = r.km[i] + (r.km[i + 1] - r.km[i]) * t;
    // Más de 1 km sin estar cerca: es otro paso. Una travesía larga sigue siendo el mismo.
    if (mejor && km - ultimo > 1) { res.push(mejor.km); mejor = null; }
    ultimo = km; if (!mejor || d < mejor.d) mejor = { km, d };
  }
  if (mejor) res.push(mejor.km); return res;
}

const plano = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function lugaresDe(r: Recorrido, nodos: NodoOsm[], puestos: PuntoRecorrido[]): Lugar[] {
  const res: Lugar[] = [];
  for (const x of nodos) {
    const g = x.tags ?? {}, clase: ClaseLugar | null = g.place ? 'pueblo' : g.mountain_pass === 'yes' || g.natural === 'saddle' ? 'puerto' : g.amenity === 'drinking_water' ? 'fuente' : g.amenity === 'fuel' ? 'gasolinera' : null; if (!clase) continue;
    const base = (g.name ?? (clase === 'fuente' ? 'Fuente' : g.brand ?? 'Gasolinera')).slice(0, 48), ele = Number(g.ele), kms = cruces(r, x.lat, x.lon, RADIO[clase === 'pueblo' ? g.place : clase] ?? 300);
    kms.forEach((km, i) => {
      if (km < 0.5 || km > r.distanciaKm - 0.5) return; // la salida y la meta ya están
      if (puestos.some((p) => (Math.abs(p.km - km) < 2 && plano(p.nombre).startsWith(plano(base))) || (clase === 'fuente' && Math.abs(p.km - km) < 0.1))) return;
      if (res.some((y) => y.clase === clase && Math.abs(y.km - km) < 0.15)) return;
      res.push({ id: `${x.id}-${i}`, clase, nombre: base, km: Math.round(km * 10) / 10, tipo: clase === 'fuente' ? 'avituallamiento' : 'otro', ...(clase === 'puerto' && ele > 0 ? { ele } : {}), ...(i ? { vuelta: i + 1 } : {}) });
    });
  }
  return res.sort((a, b) => a.km - b.km);
}
