import { describe, expect, it } from 'vitest';
import { claveTramo, consultaRuta, consultaTramo, descomprimir, leerRuta, crearRecorrido, leerTramo, tramoCercano, unirTramos, type Coord } from '@tudons/core';
const A = { lon: -0.47351234, lat: 38.6987 }, B = { lon: -0.3569, lat: 38.6797 };
describe('recorridos dibujados', () => {
  it('pide el tramo con longitud primero y el perfil de bici', () => { const q = new URLSearchParams(consultaTramo(A, B, 'carretera')); expect(q.get('lonlats')).toBe('-0.47351,38.69870|-0.35690,38.67970'); expect(q.get('profile')).toBe('fastbike'); expect(claveTramo(A, B, 'gravel')).not.toBe(claveTramo(A, B, 'carretera')); expect(claveTramo(A, B, 'gravel')).not.toBe(claveTramo(B, A, 'gravel')); });
  it('lee la respuesta y descarta lo que no es una ruta', () => { expect(leerTramo({ features: [{ geometry: { coordinates: [[0, 40, 500], [0.01, 40, 510], ['x', 1]] } }] })).toEqual([[0, 40, 500], [0.01, 40, 510]]); for (const x of [null, {}, 'error', { features: [] }, { features: [{ geometry: { coordinates: [[0, 40]] } }] }]) expect(leerTramo(x)).toBeNull(); });
  it('une tramos sin repetir el punto común y sale un recorrido con su subida', () => { const t: Coord[][] = [[[0, 40, 100], [0, 40.05, 300]], [[0, 40.05, 300], [0, 40.1, 600]]], p = unirTramos(t); expect(p).toHaveLength(3); const r = crearRecorrido(p); expect(r.distanciaKm).toBeCloseTo(11.1, 0); expect(r.desnivelPos).toBeGreaterThan(400); expect(unirTramos([[[0, 40], [0, 41]]])[0].ele).toBeNull(); });
  it('tocar la línea encuentra su tramo', () => { const t: Coord[][] = [[[0, 40], [0, 40.05]], [[0, 40.05], [0.1, 40.05]]]; expect(tramoCercano(t, { lon: 0.09, lat: 40.051 })).toBe(1); expect(tramoCercano(t, { lon: 0.001, lat: 40.001 })).toBe(0); });
  it('varios puntos van en una consulta y vuelve un tramo por cada par', () => {
    const q = JSON.parse(consultaRuta([A, B, A], 'gravel')); expect(q.locations).toHaveLength(3); expect(q.locations[0]).toMatchObject({ lon: -0.47351, lat: 38.6987 }); expect(q.costing_options.bicycle.bicycle_type).toBe('Cross');
    expect(descomprimir('_izlhA~rlgdF_{geC~ywl@_kwzCn`{nI')).toEqual([[-120.2, 38.5], [-120.95, 40.7], [-126.453, 43.252]]);
    const leg = { shape: '_izlhA~rlgdF_{geC~ywl@_kwzCn`{nI', elevation: [100, 200], elevation_interval: 1e9 }, r = leerRuta({ trip: { legs: [leg, leg] } }, 2)!; expect(r).toHaveLength(2); expect(r[0][0][2]).toBe(100); expect(r[0][2][2]).toBeLessThan(101);
    expect(leerRuta({ trip: { legs: [leg] } }, 2)).toBeNull(); expect(leerRuta({ error: 'No path' }, 1)).toBeNull();
  });
});
