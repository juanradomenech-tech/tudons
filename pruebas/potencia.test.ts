import { describe, expect, it } from 'vitest';
import { escala, mejoresMes } from '../src/lib/potencia';
const s = (id: string, y: number, m: number, mejores: Record<number, number>, x = {}) => ({ id, inicio: new Date(y, m - 1, 10, 9).getTime() / 1000, resumen: { mejores }, ...x }) as any;
describe('potencia mes a mes', () => {
  it('lo mejor de cada mes, aunque venga de salidas distintas, y los meses vacíos se quedan', () => {
    const r = mejoresMes([s('a', 2026, 10, { 60: 300, 300: 250, 1200: 200 }), s('b', 2026, 10, { 60: 280, 1200: 210, 3600: 180 }), s('c', 2026, 12, { 60: 290 }), s('d', 2024, 1, {}), s('e', 2023, 1, { 60: 999 }, { ejemplo: true })], '2026-12-28');
    expect(r.map((x) => x.mes)).toEqual(['2026-10', '2026-11', '2026-12']); expect(r[0].v[60]).toMatchObject({ w: 300, s: { id: 'a' } }); expect(r[0].v[1200]).toMatchObject({ w: 210, s: { id: 'b' } }); expect(r[0].n).toBe(2); expect(r[1].v[60]).toBeNull(); expect(r[2].v[1200]).toBeNull();
  });
  it('sin potenciómetro no hay nada', () => { expect(mejoresMes([s('a', 2026, 10, {}), s('b', 2026, 11, { 60: NaN })], '2026-12-28')).toEqual([]); });
  it('la escala abarca los datos', () => { for (const l of [[173, 249], [200, 200], [90, 1100]]) { const e = escala(l); expect(e[0]).toBeLessThan(Math.min(...l)); expect(e.at(-1)).toBeGreaterThan(Math.max(...l)); expect(e.length).toBeLessThanOrEqual(6); } });
});
