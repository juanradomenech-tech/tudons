import { describe, expect, it } from 'vitest';
import { crearRecorrido } from '@tudons/core';
import { aguanta, ajustar, planRitmo, rueda, tramos, velocidad, type Tramo } from '../src/lib/ritmo';
/** `f`: altitud según el km. Un punto cada 100 m hacia el norte. */
const ruta = (km: number, f: (k: number) => number) => crearRecorrido(Array.from({ length: km * 10 + 1 }, (_, i) => ({ lat: 40 + i * 0.0008993, lon: 0, ele: f(i / 10) })));
const T = (p: number): Tramo => ({ km: 0, largo: 100, p, ro: 1.2 }), b = { masa: 80, aire: 0.32, tope: 55 };
const onda = (k: number) => 300 + (k % 40 < 10 ? (k % 40) * 60 : k % 40 < 20 ? 600 - (k % 40 - 10) * 60 : 0), larga = ruta(120, onda);
describe('ritmo por tramos', () => {
  it('la física cuadra con valores conocidos', () => { expect(velocidad(200, T(0), b) * 3.6).toBeCloseTo(34, 0); expect(velocidad(250, T(0.08), b) * 3.6).toBeGreaterThan(11.5); expect(velocidad(250, T(0.08), b) * 3.6).toBeLessThan(13.5); expect(velocidad(0, T(-0.1), b) * 3.6).toBeCloseTo(55, 5); });
  it('en grupo se va más rápido en llano y casi igual en un puerto duro', () => { const v = (p: number, g: boolean) => velocidad(200, T(p), b, g); expect(v(0, true) / v(0, false)).toBeGreaterThan(1.1); expect(v(0.09, true) / v(0.09, false)).toBeLessThan(1.02); });
  it('sube más fuerte que en llano y descansa bajando', () => { const q = rueda(tramos(larga), 150, b, false); expect(Math.max(...q.w)).toBeGreaterThan(165); expect(Math.min(...q.w)).toBeLessThan(10); expect(q.norm).toBeGreaterThan(q.media); expect(q.en.at(-1)).toBeCloseTo(q.seg, 6); });
  it('cuanto más largo, menos se aguanta; y cuenta lo que ya has hecho, sin pasarse', () => { expect(aguanta(1)).toBeGreaterThan(aguanta(3)); expect(aguanta(3)).toBeGreaterThan(aguanta(6)); expect(aguanta(4, [{ h: 4.2, x: 0.83 }])).toBeCloseTo(0.83, 5); expect(aguanta(4, [{ h: 4.2, x: 1.2 }])).toBeCloseTo(aguanta(4) + 0.06, 5); expect(aguanta(4, [{ h: 2, x: 0.95 }])).toBe(aguanta(4)); });
  it('clava el tiempo objetivo y dice cuándo es demasiado', () => {
    const d = { r: larga, ftp: 220, bici: b, grupo: false }, p = planRitmo({ ...d, objetivoSeg: 4.6 * 3600 }); expect(p.objetivo!.ruta.seg / 3600).toBeCloseTo(4.6, 1); expect(p.objetivo!.puertos).toHaveLength(3); expect(p.posible.pide).toBeCloseTo(p.posible.aguanta, 2);
    const duro = planRitmo({ ...d, objetivoSeg: p.posible.ruta.seg * 0.9 }).objetivo!; expect(duro.pide).toBeGreaterThan(duro.aguanta); expect(planRitmo({ ...d, objetivoSeg: 2 * 3600 })).toMatchObject({ objetivo: null, imposible: true }); expect(planRitmo(d).objetivo).toBeNull();
    for (const q of p.posible.puertos) { expect(q.w).toBeLessThanOrEqual(220 * 1.05); expect(q.w).toBeGreaterThan(p.posible.ruta.llano); }
  });
  it('recupera la resistencia al aire de unas salidas hechas con ella', () => {
    const real = { masa: 72 + 9, aire: 0.41, tope: 52 }, l = [ruta(60, onda), ruta(80, () => 100), ruta(45, (k) => 100 + 20 * k), larga].map((r, i) => { const q = rueda(tramos(r), 130 + i * 15, real, false); return { r, w: q.media, seg: q.seg }; }), a = ajustar(l, 72);
    expect(a.n).toBe(4); expect(a.bici.aire).toBeCloseTo(0.41, 1); expect(a.error!).toBeLessThan(0.02); expect(ajustar(l.slice(0, 2), 72)).toMatchObject({ error: null, bici: { aire: 0.36 } });
  });
});
