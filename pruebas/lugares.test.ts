import { describe, expect, it } from 'vitest';
import { consultaLugares, crearRecorrido, cruces, localidad, lugaresDe, retipar, type NodoOsm } from '@tudons/core';
// 20 km hacia el norte y vuelta por la misma carretera
const ida = Array.from({ length: 201 }, (_, i) => ({ lat: 40 + i * 0.0009, lon: 0, ele: 100 })), r = crearRecorrido([...ida, ...[...ida].reverse().slice(1)]);
const n = (id: number, km: number, tags: Record<string, string>, m = 0): NodoOsm => ({ id, lat: 40 + km * 0.009, lon: m / 85200, tags });
describe('lugares del recorrido', () => {
  it('en ida y vuelta, un punto por cada paso', () => { const c = cruces(r, 40.045, 0.001, 300); expect(c).toHaveLength(2); expect(c[0]).toBeCloseTo(5, 0); expect(c[1]).toBeCloseTo(r.distanciaKm - 5, 0); });
  it('cada clase con su distancia, ordenados y sin repetir', () => { const l = lugaresDe(r, [n(1, 10, { place: 'village', name: 'Medio' }, 400), n(2, 15, { place: 'hamlet', name: 'Lejos' }, 400), n(3, 19.9, { mountain_pass: 'yes', name: 'Port Alt', ele: '966' }), n(4, 7, { amenity: 'drinking_water' }), n(5, 7.05, { amenity: 'drinking_water' }), n(6, 3, { natural: 'spring', name: 'Font' })], []); expect(l.map((x) => `${x.nombre} ${x.vuelta ?? 1} ${x.tipo}`)).toEqual(['Fuente 1 fuente', 'Medio 1 otro', 'Port Alt 1 otro', 'Medio 2 otro', 'Fuente 2 fuente']); expect(l[2].ele).toBe(966); });
  it('no propone la salida, la meta ni lo que ya está puesto', () => { expect(lugaresDe(r, [n(1, 0.1, { place: 'village', name: 'Casa' })], [])).toEqual([]); expect(lugaresDe(r, [n(1, 5, { place: 'village', name: 'Penàguila' })], [{ id: 'a', km: 5.4, tipo: 'otro', nombre: 'Penaguila' }]).map((x) => x.vuelta)).toEqual([2]); });
  it('gasolineras, cafeterías y bares, también los dibujados como edificio, y sin llenar la lista', () => {
    const bares = Array.from({ length: 8 }, (_, i) => n(20 + i, 12.1 + i * 0.1, { amenity: 'bar', name: `Bar ${i}` }, 10 + i * 5)), l = lugaresDe(r, [{ id: 1, type: 'way', center: { lat: 40.045, lon: 0.0005 }, tags: { amenity: 'fuel', brand: 'Repsol' } }, n(2, 8, { amenity: 'cafe' }), n(3, 9, { amenity: 'pub', name: 'Lejos' }, 200), ...bares], []).filter((x) => !x.vuelta);
    expect(l.map((x) => `${x.nombre} ${x.clase} ${x.tipo}`)).toEqual(['Repsol gasolinera gasolinera', 'Cafetería cafeteria bar', 'Bar 0 bar bar', 'Bar 1 bar bar', 'Bar 2 bar bar']); expect(consultaLugares(r)).toContain('out center');
  });
  it('devuelve su tipo a los que se pusieron como avituallamiento, sin tocar los oficiales', () => {
    const p = (id: string, km: number, nombre: string, tipo = 'avituallamiento') => ({ id, km, nombre, tipo }) as never, nodos = [n(1, 5, { amenity: 'cafe', name: 'Café Sol' }, 20), n(2, 8, { amenity: 'drinking_water' })], l = [p('a', 5, 'Café Sol'), p('b', 8, 'Fuente'), p('c', 8.1, 'Avituallamiento 1'), p('d', 12, 'Café Sol'), p('e', 5, 'Café Sol', 'control')];
    expect(retipar(r, nodos, l)!.map((x) => x.tipo)).toEqual(['bar', 'fuente', 'avituallamiento', 'avituallamiento', 'control']); expect(retipar(r, nodos, [l[2]])).toBeNull();
  });
  it('dice en qué localidad está cada sitio, o a cuánto queda la más cercana', () => {
    const v = (id: number, km: number, name: string, place = 'village', m = 0) => n(id, km, { place, name }, m), bar = (km: number, x = {}) => n(9, km, { amenity: 'bar', name: 'Cannibal', ...x }), l = [v(1, 5, 'Relleu'), v(2, 12, 'Sella'), v(3, 9, 'Mas', 'hamlet')];
    expect(localidad(bar(5.2), l)).toEqual({ sitio: 'Relleu' }); expect(localidad(bar(8.2), l)).toEqual({ sitio: 'Relleu', aKm: 3.2 }); expect(localidad(bar(9.1), l)).toEqual({ sitio: 'Mas' }); expect(localidad(bar(8.2, { 'addr:city': 'Benifallim' }), l)).toEqual({ sitio: 'Benifallim' }); expect(localidad(bar(5), [])).toEqual({});
    expect(lugaresDe(r, [...l, bar(5.2)], []).find((x) => x.clase === 'bar')).toMatchObject({ sitio: 'Relleu' });
    const p = { id: 'a', km: 5.2, nombre: 'Cannibal', tipo: 'bar' } as never; expect(retipar(r, [...l, bar(5.2)], [p])![0]).toMatchObject({ tipo: 'bar', sitio: 'Relleu' }); expect(retipar(r, [...l, bar(5.2)], [{ ...(p as object), sitio: 'Relleu' } as never])).toBeNull();
  });
  it('la consulta no crece sin límite', () => { expect(consultaLugares(r).length).toBeLessThan(25000); });
});
