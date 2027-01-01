import { describe, expect, it } from 'vitest';
import type { Hora } from '../src/lib/meteo';
import { porDias } from '../src/lib/tiempoDias';
const h = (d: string, x: Partial<Hora> = {}): Hora => ({ t: new Date(d).getTime(), temp: 10, viento: 5, de: 270, cielo: 'sol', mm: 0, ...x });
describe('el tiempo por días', () => {
  const ahora = new Date('2027-01-05T20:20').getTime(), l = [...Array.from({ length: 28 }, (_, k) => h('2027-01-05T18:00', { t: new Date('2027-01-05T18:00').getTime() + k * 36e5, temp: k })), h('2027-01-07T01:00'), h('2027-01-07T07:00', { temp: 3 }), h('2027-01-07T13:00', { temp: 15, cielo: 'lluvia', mm: 0.5, viento: 30, de: 90 }), h('2027-01-07T19:00'), h('2027-01-08T07:00')];
  const d = porDias(l, ahora);
  it('hoy empieza ahora; los demás, de 6 a 22 h; un día con un dato no sale', () => { expect(d.map((x) => x.dia)).toEqual(['2027-01-05', '2027-01-06', '2027-01-07']); expect(new Date(d[0].l[0].t).getHours()).toBe(20); expect(d[0].l).toHaveLength(4); expect(d[1].l).toHaveLength(16); });
  it('resume cielo, lluvia y viento', () => { expect(d[2]).toMatchObject({ min: 3, max: 15, cielo: 'lluvia', mm: 3, viento: 30, de: 90, cada: 6 }); expect(d[1].cada).toBe(1); });
});
