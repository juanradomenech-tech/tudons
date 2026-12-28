import { describe, expect, it } from 'vitest';
import { crearPasos, crearPausa, crearRecorrido, enKm, repartirTiempo, type Desde } from '@tudons/core';
const r = crearRecorrido(Array.from({ length: 401 }, (_, i) => ({ lat: 40 + i * 0.00045, lon: 0, ele: 100 }))), OBJ = 2400, plan = repartirTiempo(r, OBJ), S = Date.UTC(2026, 11, 28, 11);
/** Como el iPhone: cada 5 m en marcha y cada 10 s parado, con unos metros de error. */
function rueda(desde: Desde, para: [number, number][], espera = 0, previa: any = null, corta = Infinity) {
  const pa = crearPausa(previa?.pa), v = crearPasos(r, [{ id: 'a', km: 5, tipo: 'otro', nombre: 'A' }, { id: 'b', km: 12, tipo: 'otro', nombre: 'B' }], OBJ, S, '12:00', previa?.mem ?? null, desde), res: any[] = []; let t = previa?.t ?? S, km = previa?.km ?? 0, k = 0, u: any = null; const cola = [...para];
  const lee = () => { const e = enKm(r, km), j = 0.00002 * Math.sin(k++ * 1.7); u = { lat: e.lat + j, lon: j, t }; pa.lee(u.lat, u.lon, t); res.push(...v.lee({ km, t, ini: S, lat: e.lat, lon: 0, fuera: false, estado: km >= r.distanciaKm ? 'meta' : 'marcha' }, pa.parado)); };
  const quieto = (seg: number) => { for (const f = t + seg * 1000; t < f; t += 10_000) lee(); };
  if (!previa) quieto(espera);
  while (km < r.distanciaKm && km < corta) { lee(); if (cola.length && km >= cola[0][0]) quieto(cola.shift()![1]); const n = Math.min(r.distanciaKm, km + 0.005); t += (plan(n) - plan(km)) * 1000; km = n; }
  if (km >= r.distanciaKm) lee(); return { res, pa, v, t, km, u };
}
describe('autopausa', () => {
  it('sin parar no resta nada', () => { const { res, pa } = rueda('salgo', []); expect(pa.parado).toBe(0); for (const x of res) expect(Math.abs(x.dif)).toBeLessThan(5); });
  it('en una ruta propia las paradas no cuentan, y la hora que tocaba se retrasa con ellas', () => { const { res, pa } = rueda('salgo', [[3, 190], [8, 60]]); expect(Math.abs(pa.parado / 1000 - 250)).toBeLessThan(25); for (const x of res) expect(Math.abs(x.dif)).toBeLessThan(25); expect((res[0].objetivo - S) / 1000 - plan(5)).toBeGreaterThan(170); });
  it('con hora oficial sí cuentan', () => { const { res } = rueda('oficial', [[3, 190]]); expect(res[0].dif).toBeCloseTo(190, -1.3); });
  it('esperar en la salida no regala tiempo', () => { const { res } = rueda('salgo', [], 600); for (const x of res) expect(Math.abs(x.dif)).toBeLessThan(15); });
  it('si la app se reinicia a mitad, la pausa se conserva', () => { const a = rueda('salgo', [[3, 190]], 0, null, 7), b = rueda('salgo', [], 0, { mem: JSON.parse(JSON.stringify(a.v.memoria)), pa: { ...a.u, parado: a.v.memoria.parado }, t: a.t, km: a.km }); expect(b.res.map((x) => x.nombre)).toEqual(['B', '']); for (const x of b.res) expect(Math.abs(x.dif)).toBeLessThan(20); });
  it('subir despacio, a 6 km/h, no es estar parado', () => { const p = crearPausa(); for (let t = 0; t < 600; t += 3) p.lee(40 + (t * 1.667) / 111195, 0, t * 1000); expect(p.parado).toBe(0); expect(p.enPausa).toBe(false); });
});
