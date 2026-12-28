import { describe, expect, it } from 'vitest';
import { consultaLugares, crearRecorrido, cruces, lugaresDe, type NodoOsm } from '@tudons/core';
// 20 km hacia el norte y vuelta por la misma carretera
const ida = Array.from({ length: 201 }, (_, i) => ({ lat: 40 + i * 0.0009, lon: 0, ele: 100 })), r = crearRecorrido([...ida, ...[...ida].reverse().slice(1)]);
const n = (id: number, km: number, tags: Record<string, string>, m = 0): NodoOsm => ({ id, lat: 40 + km * 0.009, lon: m / 85200, tags });
describe('lugares del recorrido', () => {
  it('en ida y vuelta, un punto por cada paso', () => { const c = cruces(r, 40.045, 0.001, 300); expect(c).toHaveLength(2); expect(c[0]).toBeCloseTo(5, 0); expect(c[1]).toBeCloseTo(r.distanciaKm - 5, 0); });
  it('cada clase con su distancia, ordenados y sin repetir', () => { const l = lugaresDe(r, [n(1, 10, { place: 'village', name: 'Medio' }, 400), n(2, 15, { place: 'hamlet', name: 'Lejos' }, 400), n(3, 19.9, { mountain_pass: 'yes', name: 'Port Alt', ele: '966' }), n(4, 7, { amenity: 'drinking_water' }), n(5, 7.05, { amenity: 'drinking_water' }), n(6, 3, { natural: 'spring', name: 'Font' })], []); expect(l.map((x) => `${x.nombre} ${x.vuelta ?? 1} ${x.tipo}`)).toEqual(['Fuente 1 avituallamiento', 'Medio 1 otro', 'Port Alt 1 otro', 'Medio 2 otro', 'Fuente 2 avituallamiento']); expect(l[2].ele).toBe(966); });
  it('no propone la salida, la meta ni lo que ya está puesto', () => { expect(lugaresDe(r, [n(1, 0.1, { place: 'village', name: 'Casa' })], [])).toEqual([]); expect(lugaresDe(r, [n(1, 5, { place: 'village', name: 'Penàguila' })], [{ id: 'a', km: 5.4, tipo: 'otro', nombre: 'Penaguila' }]).map((x) => x.vuelta)).toEqual([2]); });
  it('la consulta no crece sin límite', () => { expect(consultaLugares(r).length).toBeLessThan(25000); });
});
