import { describe, expect, it } from 'vitest';
import { diaDeCiclo, mesDatos, mesesEntre } from '../src/lib/mesDatos';
const L = (d: number, h: number) => new Date(2026, 11, d, h).getTime();
const w = (d: number, x = {}) => ({ c: { ini: L(d - 1, 23), fin: L(d, 23), esf: 10 }, r: { p: 60 }, s: { ini: L(d - 1, 23), fin: L(d, 7), dur: 440 }, ...x }), sal = (d: number, h = 9) => ({ id: `s${d}${h}`, inicio: L(d, h) / 1000 }) as any;
describe('el mes de la bici y el cuerpo', () => {
  it('la noche, la recuperación y la salida caen en el mismo día', () => { const r = mesDatos([w(12)], [{ t: L(12, 9), v: 80, estimada: false }, { t: L(12, 18), v: 20, estimada: true }], [sal(12), sal(12, 18), sal(13)], '2026-12', '2026-12-28'); expect(r).toHaveLength(31); expect(r[11]).toMatchObject({ dia: '2026-12-12', carga: 100, estimada: true, esf: 10, rec: 60, sueno: 440, enCurso: false }); expect(r[11].salidas).toHaveLength(2); });
  it('un día sin salir tiene carga 0 y uno por venir, nada', () => { const r = mesDatos([], [], [], '2026-12', '2026-12-28'); expect(r[4].carga).toBe(0); expect(r[27].carga).toBe(0); expect(r[28].carga).toBeNull(); expect(r[4].rec).toBeNull(); });
  it('hoy, el esfuerzo sigue subiendo; sin sueño, el día sale de la hora de empezar', () => { expect(mesDatos([w(28, { c: { ini: L(27, 23), esf: 4 } })], [], [], '2026-12', '2026-12-28')[27]).toMatchObject({ esf: 4, enCurso: true }); expect(diaDeCiclo({ c: { ini: L(9, 23) } })).toBe('2026-12-10'); expect(diaDeCiclo({})).toBeNull(); });
  it('meses seguidos, también al cambiar de año', () => { expect(mesesEntre('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']); expect(mesesEntre('2026-12', '2026-12')).toEqual(['2026-12']); });
});
