import { describe, expect, it } from 'vitest';
import { agrupar, deSiempre, sitios, type Linea } from '../src/lib/rutas';
/** Una vuelta redonda de radio r km. */
const vuelta = (lat: number, lon: number, r: number, n = 240, ini = 0, ruido = 0): Linea => { const a = Array.from({ length: n + 1 }, (_, i) => ((i / n + ini) * 2 * Math.PI)); return { lat: a.map((x, i) => lat + (Math.sin(x) * r) / 111.3 + Math.sin(i * 7) * ruido), lon: a.map((x, i) => lon + (Math.cos(x) * r) / 86.8 + Math.cos(i * 5) * ruido) }; };
const g = (...l: { r: Linea | null; km: number }[]) => agrupar(l.map((x, i) => ({ ...x, i })), (x) => x.r, (x) => x.km).map((q) => q.todas.map((x) => x.i)), R = (l: Linea): Linea => ({ lat: [...l.lat].reverse(), lon: [...l.lon].reverse() });
describe('rutas iguales', () => {
  const a = vuelta(38.7, -0.5, 8);
  it('la misma, con el ruido del GPS, menos puntos, al revés o empezando en otro sitio', () => expect(g({ r: a, km: 50 }, { r: vuelta(38.7, -0.5, 8, 90, 0, 0.0006), km: 50.6 }, { r: R(a), km: 50 }, { r: vuelta(38.7, -0.5, 8, 240, 0.4), km: 49.8 })).toEqual([[0, 1, 2, 3]]));
  it('no junta la de al lado, la más larga ni la mitad de una', () => expect(g({ r: a, km: 50 }, { r: vuelta(38.72, -0.5, 8), km: 50 }, { r: vuelta(38.7, -0.5, 9), km: 56 }, { r: { lat: a.lat.slice(0, 120), lon: a.lon.slice(0, 120) }, km: 25 })).toEqual([[0], [1], [2], [3]]));
  it('con un rodeo corto sigue siendo la misma; con uno largo, no', () => { const con = (k: number): Linea => ({ lat: [...a.lat, ...Array.from({ length: 20 }, (_, i) => 38.7 + (i * k) / 111.3 / 20)], lon: [...a.lon, ...Array.from({ length: 20 }, (_, i) => a.lon[240] + (i * k) / 86.8 / 20)] }); expect(g({ r: a, km: 50 }, { r: con(1), km: 51 })).toEqual([[0, 1]]); expect(g({ r: a, km: 50 }, { r: con(9), km: 54 })).toEqual([[0], [1]]); });
  it('sin GPS no cuenta', () => { expect(g({ r: null, km: 30 }, { r: a, km: 50 })).toEqual([[1]]); expect(g()).toEqual([]); });
  it('aguanta mil salidas', () => { const l = Array.from({ length: 1000 }, (_, i) => ({ r: vuelta(38.7 + (i % 40) * 0.02, -0.5, 8, 300), km: 50 })), t0 = performance.now(), n = g(...l).length; expect(n).toBe(40); expect(performance.now() - t0).toBeLessThan(6000); });
  it('los números no se amontonan en la salida', () => { const l = [a, vuelta(38.7, -0.5 + 16 / 86.8, 8, 240, 0.5)], [p, q] = sitios(l); expect(Math.hypot((p.lat - q.lat) * 111, (p.lon - q.lon) * 87)).toBeGreaterThan(10); });
  it('una salida de viaje no aleja el mapa', () => expect(deSiempre([a, vuelta(38.8, -0.4, 5), vuelta(45, 6, 8)])).toEqual([true, true, false]));
});
