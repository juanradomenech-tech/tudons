import { describe, expect, it } from 'vitest';
import { crearRecuerdos } from '../src/lib/recuerda';
const p = { sorbos: [900, 1800, 2700].map((seg) => ({ seg, km: seg / 180, ml: 100 })), tomas: [{ seg: 1860, km: 10, g: 25, que: 'platano' as const }], rellenos: [{ id: 'a', nombre: 'Bar', km: 12, seg: 2200, ml: 500 }] };
describe('recordar beber y comer en ruta', () => {
  it('avisa a su tiempo, una vez, y junta lo que cae casi a la vez', () => { const r = crearRecuerdos(p); expect(r.lee(890, 5, 0)).toBeNull(); expect(r.lee(901, 5, 0)).toEqual({ bebe: 100, come: null, rellena: null }); expect(r.lee(905, 5, 0)).toBeNull(); expect(r.lee(1800, 9, 0)).toEqual({ bebe: 100, come: 'platano', rellena: null }); expect(r.lee(1870, 9.5, 0)).toBeNull(); });
  it('bajando fuerte espera, pero no para siempre', () => { const r = crearRecuerdos(p); expect(r.lee(950, 5, -7)).toBeNull(); expect(r.lee(1000, 5, 1)).not.toBeNull(); const q = crearRecuerdos(p); expect(q.lee(1100, 5, -7)).toBeNull(); expect(q.lee(1145, 5, -7)).not.toBeNull(); });
  it('rellenar va por sitio, 400 m antes, y no si ya se ha pasado de largo', () => { const r = crearRecuerdos(p); r.lee(900, 5, 0); expect(r.lee(1000, 11.7, 0)).toEqual({ bebe: null, come: null, rellena: 'Bar' }); expect(r.lee(1010, 12, 0)).toBeNull(); expect(crearRecuerdos(p).lee(100, 14, 0)).toBeNull(); });
  it('tras un rato sin GPS da un solo aviso; al retomar no repite lo de antes', () => { const r = crearRecuerdos(p); expect(r.lee(2750, 11, 0)).toEqual({ bebe: 100, come: 'platano', rellena: null }); expect(r.lee(2760, 11, 0)).toBeNull(); const q = crearRecuerdos(p, { seg: 1900, km: 12.5 }); expect(q.lee(1950, 12.6, 0)).toBeNull(); expect(q.lee(2700, 15, 0)).toEqual({ bebe: 100, come: null, rellena: null }); });
});
