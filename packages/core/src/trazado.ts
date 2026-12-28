import type { PuntoGeo } from './tipos';
/** Recorridos dibujados a mano: cada tramo entre dos puntos lo calcula BRouter con mapas de OpenStreetMap. */
export type Coord = [number, number, number?]; // lon, lat, altitud
export interface Hito { lon: number; lat: number }
export const VIAS = { carretera: 'fastbike', gravel: 'gravel' } as const;
export type Via = keyof typeof VIAS;
const c5 = (h: Hito) => `${h.lon.toFixed(5)},${h.lat.toFixed(5)}`;
export const claveTramo = (a: Hito, b: Hito, v: Via) => `${v}|${c5(a)}|${c5(b)}`;
export const consultaTramo = (a: Hito, b: Hito, v: Via) => new URLSearchParams({ lonlats: `${c5(a)}|${c5(b)}`, profile: VIAS[v], alternativeidx: '0', format: 'geojson' }).toString();
/** Coordenadas de la respuesta, o null si no es un recorrido. */
export function leerTramo(j: unknown): Coord[] | null {
  const l = (j as { features?: { geometry?: { coordinates?: unknown } }[] })?.features?.[0]?.geometry?.coordinates; if (!Array.isArray(l)) return null;
  const v = l.filter((c): c is Coord => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1])); return v.length > 1 ? v : null;
}
/** Une los tramos sin repetir el punto en que se tocan. */
export const unirTramos = (l: Coord[][]): PuntoGeo[] => { const r: PuntoGeo[] = []; for (const t of l) for (const [lon, lat, ele] of t) { const u = r[r.length - 1]; if (!u || u.lat !== lat || u.lon !== lon) r.push({ lat, lon, ele: Number.isFinite(ele) ? ele! : null }); } return r; };
/** Tramo que pasa más cerca de un punto: ahí se mete un hito al tocar la línea. */
export function tramoCercano(tramos: Coord[][], p: Hito): number { const k = Math.cos((p.lat * Math.PI) / 180); let mejor = 0, d = Infinity; tramos.forEach((t, i) => { for (const [lon, lat] of t) { const x = ((lon - p.lon) * k) ** 2 + (lat - p.lat) ** 2; if (x < d) { d = x; mejor = i; } } }); return mejor; }
