import { describe, expect, it } from 'vitest';
import { porAnios, posDia } from '../src/lib/anios';
import { curva, frescor } from '../src/lib/forma42';
import { histo, reparto } from '../src/lib/intensidad';
const t0 = (d: string) => new Date(`${d}T09:00`).getTime(), dias = (n: number, v: number) => Array.from({ length: n }, (_, i) => ({ t: new Date(2026, 0, 1 + i, 9).getTime(), v, estimada: false }));
describe('forma, fatiga y frescura', () => {
  it('con la misma carga cada día, las dos tienden a ella y la frescura a cero', () => { const l = curva(dias(300, 60), '2026-10-27'), u = l.at(-1)!; expect(u.dia).toBe('2026-10-27'); expect(u.forma).toBeCloseTo(60, 0); expect(u.fatiga).toBeCloseTo(60, 1); expect(Math.abs(u.frescura)).toBeLessThan(1); });
  it('al parar, la fatiga baja antes que la forma y aparece la frescura', () => { const u = curva(dias(300, 60), '2026-11-06').at(-1)!; expect(u.fatiga).toBeLessThan(u.forma); expect(u.frescura).toBeGreaterThan(5); expect(frescor(u.frescura)).toBe('fresco'); });
  it('la previsión sigue con la carga habitual y va marcada', () => { const l = curva(dias(300, 60), '2026-10-27', '2026-11-10'); expect(l.at(-1)).toMatchObject({ dia: '2026-11-10', previsto: true }); expect(l.filter((x) => x.previsto)).toHaveLength(14); expect(l.at(-1)!.carga).toBeCloseTo(60, 5); });
  it('sin salidas no hay curva', () => expect(curva([], '2026-10-27')).toEqual([]));
});
describe('intensidad', () => {
  it('reparte los segundos con los mismos límites que las zonas', () => { const h = { w: histo([0, 134, 135, 188, 189, 400, NaN]), fc: histo([]) }; expect(reparto(h, 'w', 180)).toEqual([2, 2, 2]); expect(reparto(h, 'fc', 180)).toEqual([0, 0, 0]); });
});
describe('por años', () => {
  const s = (d: string, km: number, x = {}) => ({ id: d, inicio: t0(d) / 1000, resumen: { distanciaKm: km, marcha: 3600, desnivel: null }, ...x }) as any;
  it('acumula, corta el año en curso hoy y alinea las fechas', () => { const l = porAnios([s('2025-01-10', 50), s('2025-12-31', 30), s('2026-03-01', 40), s('2026-01-01', 10, { ejemplo: true })], '2026-03-05'); expect(l.map((x) => x.a)).toEqual([2026, 2025]); expect(l[0].v.km).toHaveLength(posDia('2026-03-05') + 1); expect(l[0].v.km.at(-1)).toBe(40); expect(l[1].v.km).toHaveLength(366); expect(l[1].v.km.at(-1)).toBe(80); expect(l[1].v.m.at(-1)).toBe(0); expect(posDia('2025-03-01')).toBe(posDia('2024-03-01')); });
});
