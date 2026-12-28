import { describe, expect, it } from 'vitest';
import { repartir } from '../src/lib/eventos';
const e = (id: string, fecha: string, salida = '08:00') => ({ id, fecha, salida });
describe('eventos próximos y realizados', () => {
  it('los próximos por cercanía y los realizados por lo reciente', () => {
    const r = repartir([e('mar', '2027-03-14'), e('man', '2026-12-29'), e('hoyB', '2026-12-28', '17:00'), e('hoyA', '2026-12-28', '09:00'), e('nov', '2026-11-02'), e('ayer', '2026-12-27')], '2026-12-28', new Set(['hoyA']));
    expect(r.proximos.map((x) => x.id)).toEqual(['hoyB', 'man', 'mar']); expect(r.realizados.map((x) => x.id)).toEqual(['hoyA', 'ayer', 'nov']);
  });
  it('un evento futuro no cuenta como realizado aunque lo parezca', () => { expect(repartir([e('a', '2027-01-01')], '2026-12-28', new Set(['a'])).realizados).toEqual([]); });
});
