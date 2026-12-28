import type { PuntoGeo } from './tipos';
import { distanciaM } from './geo';
/** Recorridos dibujados a mano. Los calcula Valhalla con mapas de OpenStreetMap; BRouter es la reserva. */
export type Coord = [number, number, number?]; // lon, lat, altitud
export interface Hito { lon: number; lat: number }
export const VIAS = { carretera: 'fastbike', gravel: 'gravel' } as const;
export type Via = keyof typeof VIAS;
const c5 = (h: Hito) => `${h.lon.toFixed(5)},${h.lat.toFixed(5)}`;
export const claveTramo = (a: Hito, b: Hito, v: Via) => `${v}|${c5(a)}|${c5(b)}`;
export const consultaTramo = (a: Hito, b: Hito, v: Via) => new URLSearchParams({ lonlats: `${c5(a)}|${c5(b)}`, profile: VIAS[v], alternativeidx: '0', format: 'geojson' }).toString();
const COSTES = { carretera: { bicycle_type: 'Road', use_roads: 0.6, avoid_bad_surfaces: 0.8 }, gravel: { bicycle_type: 'Cross', use_roads: 0.3, avoid_bad_surfaces: 0.1 } };
/** Varios hitos seguidos en una sola consulta a Valhalla: devuelve un tramo por cada par. */
export const consultaRuta = (l: Hito[], v: Via) => JSON.stringify({ locations: l.map((h) => ({ lon: Number(h.lon.toFixed(5)), lat: Number(h.lat.toFixed(5)), type: 'break' })), costing: 'bicycle', costing_options: { bicycle: COSTES[v] }, directions_type: 'none', elevation_interval: 30 });
/** Línea comprimida de Valhalla, con seis decimales. */
export function descomprimir(s: string): Coord[] {
  const r: Coord[] = []; let i = 0, lat = 0, lon = 0; const n = () => { let v = 0, d = 0, b: number; do { b = s.charCodeAt(i++) - 63; v |= (b & 31) << d; d += 5; } while (b >= 32 && i < s.length); return v & 1 ? ~(v >> 1) : v >> 1; };
  while (i < s.length) { lat += n(); lon += n(); r.push([lon / 1e6, lat / 1e6]); } return r;
}
/** Tramos de la respuesta, con la altitud repartida por distancia. null si falta alguno. */
export function leerRuta(j: unknown, n: number): Coord[][] | null {
  const legs = (j as { trip?: { legs?: { shape?: string; elevation?: number[]; elevation_interval?: number }[] } })?.trip?.legs; if (!Array.isArray(legs) || legs.length !== n) return null;
  const r = legs.map((l): Coord[] => {
    const c = descomprimir(l.shape ?? ''), e = l.elevation, paso = l.elevation_interval ?? 30; if (!e || e.length < 2) return c;
    let d = 0; return c.map(([lon, lat], i) => { if (i) d += distanciaM(c[i - 1][1], c[i - 1][0], lat, lon); const x = Math.min(d / paso, e.length - 1), a = Math.floor(x), b = Math.min(a + 1, e.length - 1); return [lon, lat, e[a] + (e[b] - e[a]) * (x - a)]; });
  });
  return r.every((c) => c.length > 0) ? r.map((c) => (c.length > 1 ? c : [c[0], c[0]])) : null;
}
/** Coordenadas de la respuesta de BRouter, o null si no es un recorrido. */
export function leerTramo(j: unknown): Coord[] | null {
  const l = (j as { features?: { geometry?: { coordinates?: unknown } }[] })?.features?.[0]?.geometry?.coordinates; if (!Array.isArray(l)) return null;
  const v = l.filter((c): c is Coord => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1])); return v.length > 1 ? v : null;
}
/** Une los tramos sin repetir el punto en que se tocan. */
export const unirTramos = (l: Coord[][]): PuntoGeo[] => { const r: PuntoGeo[] = []; for (const t of l) for (const [lon, lat, ele] of t) { const u = r[r.length - 1]; if (!u || u.lat !== lat || u.lon !== lon) r.push({ lat, lon, ele: Number.isFinite(ele) ? ele! : null }); } return r; };
/** Tramo que pasa más cerca de un punto: ahí se mete un hito al tocar la línea. */
export function tramoCercano(tramos: Coord[][], p: Hito): number { const k = Math.cos((p.lat * Math.PI) / 180); let mejor = 0, d = Infinity; tramos.forEach((t, i) => { for (const [lon, lat] of t) { const x = ((lon - p.lon) * k) ** 2 + (lat - p.lat) ** 2; if (x < d) { d = x; mejor = i; } } }); return mejor; }
