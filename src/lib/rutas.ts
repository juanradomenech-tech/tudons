import { distanciaM, type Recorrido } from '@tudons/core';
/** Agrupa las salidas (o los eventos) que van por el mismo sitio, para dibujar cada ruta una sola vez con el número de veces. */
export type Linea = Pick<Recorrido, 'lat' | 'lon'>;
export interface Ruta<X> { /** La que se dibuja: la primera que llega, que es la más nueva. */ x: X; r: Linea; km: number; todas: X[] }
/** Celdas de unos 200 m. Dos rutas son la misma si casi todo el camino de cada una pasa junto al de la otra. */
const LADO = 200, GRADO = 111_320, CUBRE = 0.9;
interface Huella { celdas: Set<number>; cerca: Set<number>; lat: number; lon: number }
function huella(r: Linea, kLon: number): Huella {
  const celdas = new Set<number>(), cerca = new Set<number>(), pon = (la: number, lo: number) => { const y = Math.round((la * GRADO) / LADO), x = Math.round((lo * GRADO * kLon) / LADO), c = y * 1e6 + x; if (celdas.has(c)) return; celdas.add(c); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) cerca.add((y + a) * 1e6 + x + b); };
  for (let i = 0; i < r.lat.length; i++) { pon(r.lat[i], r.lon[i]); if (!i) continue; const n = Math.floor(distanciaM(r.lat[i - 1], r.lon[i - 1], r.lat[i], r.lon[i]) / (LADO / 2)); if (n < 500) for (let k = 1; k <= n; k++) pon(r.lat[i - 1] + ((r.lat[i] - r.lat[i - 1]) * k) / (n + 1), r.lon[i - 1] + ((r.lon[i] - r.lon[i - 1]) * k) / (n + 1)); }
  let la = 0, lo = 0; for (let i = 0; i < r.lat.length; i++) { la += r.lat[i]; lo += r.lon[i]; } return { celdas, cerca, lat: la / r.lat.length, lon: lo / r.lat.length };
}
const dentro = (a: Huella, b: Huella) => { let n = 0; for (const c of a.celdas) if (b.cerca.has(c)) n++; return n / a.celdas.size; };
/** Vale al revés, empezando en otro sitio de la misma vuelta o con un rodeo corto. `linea` null: sin GPS, no cuenta. */
export function agrupar<X>(l: X[], linea: (x: X) => Linea | null | undefined, km: (x: X) => number): Ruta<X>[] {
  const con = l.flatMap((x) => { const r = linea(x); return r && r.lat.length > 1 ? [{ x, r }] : []; }); if (!con.length) return []; const kLon = Math.cos((con[0].r.lat[0] * Math.PI) / 180), g: (Ruta<X> & { h: Huella })[] = [];
  for (const { x, r } of con) { const h = huella(r, kLon), d = km(x), y = g.find((q) => Math.abs(q.km - d) <= Math.max(1.5, q.km * 0.1) && distanciaM(q.h.lat, q.h.lon, h.lat, h.lon) < 1500 + q.km * 60 && dentro(h, q.h) >= CUBRE && dentro(q.h, h) >= CUBRE); if (y) y.todas.push(x); else g.push({ x, r, km: d, todas: [x], h }); }
  return g.map(({ h: _, ...q }) => q);
}
/** Dónde poner cada número: en su línea, lejos de la salida (que suele ser la misma) y de los demás números. */
export function sitios(l: Linea[]): { lat: number; lon: number }[] {
  const puestos: { lat: number; lon: number }[] = []; for (const r of l) { const n = r.lat.length, c = [0.5, 0.4, 0.6, 0.3, 0.7, 0.25, 0.75, 0.2, 0.8].map((f) => { const i = Math.min(n - 1, Math.round(f * (n - 1))); return { lat: r.lat[i], lon: r.lon[i] }; }); let m = c[0], v = -1; for (const p of c) { const q = Math.min(distanciaM(p.lat, p.lon, r.lat[0], r.lon[0]), ...puestos.map((y) => distanciaM(p.lat, p.lon, y.lat, y.lon))); if (q > v) { v = q; m = p; } } puestos.push(m); } return puestos;
}
/** Las que están en la zona de siempre. Una salida de viaje no debe alejar tanto el mapa que no se vea nada. */
export function deSiempre(l: Linea[], radioKm = 70): boolean[] { if (!l.length) return []; const med = (x: number[]) => [...x].sort((a, b) => a - b)[x.length >> 1], la = med(l.map((r) => r.lat[0])), lo = med(l.map((r) => r.lon[0])); return l.map((r) => distanciaM(r.lat[0], r.lon[0], la, lo) < radioKm * 1000); }
