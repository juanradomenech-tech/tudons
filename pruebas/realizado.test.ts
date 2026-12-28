import { describe, expect, it } from 'vitest';
import { compararConEvento, crearRecorrido, crearSeguidor, enKm, repartirTiempo, type Desde, type PuntoRecorrido, type Series } from '@tudons/core';
// 10 km llanos y un puerto de 5 km al 6 %, bajada y vuelta al llano
const ele = (k: number) => (k < 10 ? 100 : k < 15 ? 100 + (k - 10) * 60 : k < 20 ? 400 - (k - 15) * 60 : 100);
const r = crearRecorrido(Array.from({ length: 601 }, (_, i) => ({ lat: 40 + i * 0.00045, lon: 0, ele: ele(i * 0.05) }))), OBJ = 4500, plan = repartirTiempo(r, OBJ), S = Date.UTC(2026, 11, 28, 11, 30), P: PuntoRecorrido[] = [{ id: 'a', km: 9, tipo: 'otro', nombre: 'A' }, { id: 'b', km: 15, tipo: 'corte', nombre: 'B', corte: '13:20' }];
/** Graba una salida: `f` es cuánto más lento va en cada km; `para` para esos segundos en el km 9,5. */
function graba({ f = (_: number): number => 1, para = 0, antes = 0, hasta = r.distanciaKm, desvio = false } = {}) {
  const s: Series = { t: [], lat: [], lon: [], alt: [], km: [], vel: [], fc: [], w: [], cad: [], temp: [] }; let t = 0;
  const pon = (lat: number, lon: number, v: number) => { s.t.push(t); s.lat.push(lat); s.lon.push(lon); s.alt.push(100); s.km.push(0); s.vel.push(v); s.fc.push(150); s.w.push(200); s.cad.push(80); s.temp.push(15); };
  for (; t < antes; t += 2) pon(40 - 0.02 + (0.02 * t) / antes, 0.004 * (1 - t / antes), 20);
  let km = 0, hecho = false;
  while (km < hasta) { if (para && km > 9.5 && !hecho) { hecho = true; const fin = t + para; for (; t < fin; t += 2) { const e = enKm(r, km); pon(e.lat, e.lon, 0); } } const e = enKm(r, km); pon(e.lat, desvio && km > 3 && km < 5 ? 0.006 : e.lon, 25); const n = Math.min(r.distanciaKm, km + 0.01); t += (plan(n) - plan(km)) * f(km); km = n; }
  const e = enKm(r, hasta); pon(e.lat, e.lon, 20); return s;
}
const mira = (o: Parameters<typeof graba>[0], tarde = 0, d: Desde = 'salgo') => compararConEvento(r, P, OBJ, S, '12:30', d, (S + tarde * 1000) / 1000, graba(o))!;
describe('lo previsto y lo hecho', () => {
  it('clavado al plan: todo a cero, salga cuando salga', () => { for (const t of [0, 1500]) { const x = mira({}, t); expect(x.llego).not.toBeNull(); expect(Math.abs(x.dif!)).toBeLessThan(10); expect(Math.abs(x.total - OBJ)).toBeLessThan(15); for (const p of x.pasos) expect(Math.abs(p.dif!)).toBeLessThan(10); expect(Math.max(...x.curva!.dif.map(Math.abs))).toBeLessThan(15); } });
  it('hora oficial: salir tarde cuenta y el corte también', () => { const x = mira({}, 300, 'oficial'); expect(x.dif!).toBeCloseTo(300, -1.3); expect(x.pasos.find((p) => p.nombre === 'B')!.corte).not.toBeNull(); });
  it('una subida un 20 % más lenta solo se nota en el puerto', () => { const x = mira({ f: (k) => (k >= 10 && k < 15 ? 1.2 : 1) }), p = x.puertos[0]; expect(x.puertos).toHaveLength(1); expect(p.seg / p.previsto!).toBeGreaterThan(1.15); expect(p.seg / p.previsto!).toBeLessThan(1.22); expect(Math.abs(x.pasos[0].dif!)).toBeLessThan(10); expect(x.dif!).toBeGreaterThan(200); expect(p.w).toBeCloseTo(200, 0); expect(p.fc).toBeCloseTo(150, 0); });
  it('una parada de 4 min sale como tiempo parado', () => { const x = mira({ para: 240 }); expect(Math.abs(x.parado - 240)).toBeLessThan(15); expect(Math.abs(x.dif! - 240)).toBeLessThan(15); expect(x.paradas).toHaveLength(1); expect(x.paradas[0].km).toBeCloseTo(9.5, 0); expect(Math.abs(x.paradas[0].seg - 240)).toBeLessThan(8); });
  it('las pausas automáticas, cortas o largas, cuentan como paradas', () => { const s = graba({}), k = s.lat.findIndex((l) => l > 40.0563), j = s.lat.findIndex((l) => l > 40.16); s.t = s.t.map((x, i) => x + (i > k ? 190 : 0) + (i > j ? 47 : 0)); s.vel[k] = 0; s.vel[j] = 0; s.vel[k + 1] = 0; s.vel[j + 1] = 0; const x = compararConEvento(r, P, OBJ, S, '12:30', 'salgo', S / 1000, s)!; expect(x.paradas).toHaveLength(2); expect(Math.abs(x.parado - 237)).toBeLessThan(15); });
  it('lo rodado hasta la salida no cuenta', () => { const x = mira({ antes: 900 }); expect(Math.abs(x.total - OBJ)).toBeLessThan(40); });
  it('sin llegar a meta, se compara hasta donde se llegó; con menos de la mitad, no hay comparación', () => { const x = mira({ hasta: 20 }); expect(x.llego).toBeNull(); expect(x.hastaKm).toBeCloseTo(20, 0); expect(Math.abs(x.dif!)).toBeLessThan(15); expect(mira({ hasta: 8 })).toBeNull(); });
  it('tras un desvío de 2 km se vuelve a encontrar el recorrido', () => { const x = mira({ desvio: true }); expect(x.llego).not.toBeNull(); expect(x.pasos.map((p) => p.nombre)).toEqual(['A', 'B', '']); const s = crearSeguidor(r); let u: any; graba({ desvio: true }).lat.forEach((la, i, a) => { u = s(la, i > 0 && a[i] > 40.027 && a[i] < 40.045 ? 0.006 : 0, i * 5000 + 1) ?? u; }); expect(u.estado).toBe('meta'); });
  it('otra ruta no es este evento, y sin objetivo hay tiempos pero no diferencias', () => { const s = graba({}); s.lon = s.lon.map((x) => x + 0.3); expect(compararConEvento(r, P, OBJ, S, '12:30', 'salgo', S / 1000, s)).toBeNull(); const x = compararConEvento(r, P, null, S, '12:30', 'salgo', S / 1000, graba({}))!; expect(x.dif).toBeNull(); expect(x.curva).toBeNull(); expect(x.pasos[0].t).toBeGreaterThan(S); });
});
