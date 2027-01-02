import { describe, expect, it } from 'vitest';
import type { Hora } from '../src/lib/meteo';
import { gradoUv, leerPrevision, uvMax, uvSol } from '../src/lib/meteo';
import { porDias } from '../src/lib/tiempoDias';
const h = (d: string, x: Partial<Hora> = {}): Hora => ({ t: new Date(d).getTime(), temp: 10, viento: 5, de: 270, cielo: 'sol', mm: 0, ...x });
describe('el tiempo por días', () => {
  const ahora = new Date('2027-01-05T20:20').getTime(), l = [...Array.from({ length: 28 }, (_, k) => h('2027-01-05T18:00', { t: new Date('2027-01-05T18:00').getTime() + k * 36e5, temp: k })), h('2027-01-07T01:00'), h('2027-01-07T07:00', { temp: 3 }), h('2027-01-07T13:00', { temp: 15, cielo: 'lluvia', mm: 0.5, viento: 30, de: 90 }), h('2027-01-07T19:00'), h('2027-01-08T07:00')];
  const d = porDias(l, ahora);
  it('hoy empieza ahora; los demás, el día entero; un día con un dato no sale', () => { expect(d.map((x) => x.dia)).toEqual(['2027-01-05', '2027-01-06', '2027-01-07']); expect(d[0].l.map((x) => x.t)).toEqual([ahora, ...[21, 22, 23, 24].map((k) => new Date('2027-01-05T00:00').getTime() + k * 36e5)]); expect(d[0].l[0].temp).toBeCloseTo(2.33, 1); expect(d[1].l).toHaveLength(22); });
  it('resume cielo, lluvia y viento', () => { expect(d[2]).toMatchObject({ min: 3, max: 15, cielo: 'lluvia', mm: 3, viento: 30, de: 90, cada: 6 }); expect(d[1].cada).toBe(1); });
  it('índice ultravioleta: el calculado se parece al de MET Norway y no hay de noche', () => {
    const M = { lat: 40.42, lon: -3.7 }, v = (x: string) => uvSol(Date.parse(x), M.lat, M.lon); // MET Norway, 2-1-2027 en Madrid: 0,4 / 1,7 / 0,6
    expect(v('2027-01-02T09:00Z')).toBeCloseTo(0.4, 0); expect(Math.abs(v('2027-01-02T12:00Z') - 1.7)).toBeLessThan(0.3); expect(Math.abs(v('2027-01-02T15:00Z') - 0.6)).toBeLessThan(0.3); expect(v('2027-01-02T20:00Z')).toBe(0); expect(v('2027-06-21T12:00Z')).toBeGreaterThan(8); expect(v('2027-06-21T12:00Z')).toBeLessThan(12);
    expect([2.4, 2.5, 5.6, 8, 11].map(gradoUv)).toEqual(['bajo', 'moderado', 'alto', 'muyAlto', 'extremo']);
    const l = [h('2027-01-05T10:00', { uv: 1 }), h('2027-01-05T13:00', { uv: 4 }), h('2027-01-05T16:00', { uv: 1 })]; expect(uvMax(l, M, l[0].t, l[2].t)).toEqual({ v: 4, t: l[1].t });
    expect(leerPrevision({ properties: { timeseries: [{ time: '2027-01-05T10:00:00Z', data: { instant: { details: { air_temperature: 5, ultraviolet_index_clear_sky: 1.4 } }, next_1_hours: { summary: { symbol_code: 'fair_day' } } } }] } })[0].uv).toBe(1.4);
  });
});
