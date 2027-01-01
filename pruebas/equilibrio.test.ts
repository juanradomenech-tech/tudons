import { describe, expect, it } from 'vitest';
import { equilibrio, trasElFuerte } from '../src/lib/equilibrio';
const t = (d: number, h: number) => new Date(2027, 0, d, h).getTime(), c = (d: number, rec: number, esf: number, fin = true) => ({ c: { ini: t(d - 1, 23), esf, ...(fin ? { fin: t(d, 23) } : {}) }, r: { p: rec }, s: { fin: t(d, 7) } });
describe('recuperación y esfuerzo', () => {
  const w = { dias: { a: c(4, 70, 10), b: c(5, 60, 18), d: c(6, 40, 5), e: c(8, 72, 9), f: c(9, 65, 8), g: c(10, 66, 6, false) } }, l = equilibrio(w, '2027-01-10', 7);
  it('cada ciclo, en el día en que se despierta; los huecos, vacíos', () => { expect(l.map((x) => [x.dia.slice(8), x.rec, x.esf])).toEqual([['04', 70, 10], ['05', 60, 18], ['06', 40, 5], ['07', undefined, undefined], ['08', 72, 9], ['09', 65, 8], ['10', 66, 6]]); expect(l[6].va).toBe(true); });
  it('compara la mañana tras el día más fuerte con las demás', () => { const z = trasElFuerte(l)!; expect(z).toMatchObject({ dia: '2027-01-05', esf: 18, rec: 40 }); expect(z.otras).toBeCloseTo((60 + 65 + 66) / 3); expect(trasElFuerte(l.slice(4))).toBeNull(); });
});
