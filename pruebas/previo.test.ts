import { describe, expect, it } from 'vitest';
import { buscarPuertos } from '@tudons/core';
import { parecidas, reto, subidas } from '../src/lib/previo';
const n = 201, H = Date.parse('2026-12-28T18:00Z'), r = { km: Array.from({ length: n }, (_, i) => i / 10), lat: Array.from({ length: n }, (_, i) => 38 + i * 0.0009), lon: Array(n).fill(-0.4), ele: Array.from({ length: n }, (_, i) => 500 + Math.min(i, 100) * 6 - Math.max(0, i - 100) * 6), distanciaKm: 20, desnivelPos: 600, desnivelNeg: 600, esBucle: false } as any;
const p = buscarPuertos(r)[0], at = (k: number): [number, number] => [38 + k * 0.009, -0.4], s = (d: number, min: number, km = 20, lon = -0.4) => ({ id: `s${d}`, inicio: H / 1000 - d * 86400, trazo: { lat: r.lat, lon: Array(n).fill(lon) }, resumen: { distanciaKm: km, marcha: min * 60, puertos: [{ seg: min * 30, longitudKm: p.longitudKm, ini: at(p.iniKm), fin: at(p.finKm) }] } }) as any;
describe('antes de salir', () => {
  const ss = [s(1, 60), s(20, 50), s(90, 55), s(400, 10), s(5, 60, 30), s(6, 20, 20, -0.5)];
  it('cuenta solo las salidas del último año, por el mismo sitio y de largo parecido', () => { expect(parecidas({ recorrido: r }, ss, H)).toEqual({ n: 3, media: 55 * 60, mejor: 50 * 60 }); expect(parecidas({ recorrido: r }, ss.slice(0, 2), H)).toBeNull(); });
  it('compara tu subida habitual con el plan', () => { const [x] = subidas({ recorrido: r, objetivoMin: 60 }, ss.slice(0, 3), H); expect(x.n).toBe(3); expect(x.media).toBeCloseTo(27.5 * 60, 5); expect(x.plan).toBeGreaterThan(30 * 60); expect(subidas({ recorrido: r, objetivoMin: null }, ss.slice(0, 3), H)[0].plan).toBeNull(); });
  it('valora el objetivo', () => { const m = { n: 3, media: 3300, mejor: 3000 }; expect([2900, 3100, 3300, 3600].map((o) => reto(o, m))).toEqual(['record', 'exigente', 'media', 'comodo']); });
});
