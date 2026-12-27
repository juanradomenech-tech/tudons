import { describe, expect, it } from 'vitest';
// @ts-ignore: función de servidor en JavaScript
import { esBici, inicioDe, traer } from '../functions/garmin.js';
const act = (id: number, tipo: any = { typeKey: 'road_biking', parentTypeId: 2 }) => ({ activityId: id, activityName: `S${id}`, startTimeGMT: '2026-12-27 08:01:02', activityType: tipo });
function montar(lista: any[], fallo: (u: string) => number | undefined = () => undefined) {
  const db: any = {}, urls: string[] = [];
  const poner = async (c: any) => { for (const [k, v] of Object.entries(c)) { const p = k.split('/'), u = p.pop()!; let o = db; for (const x of p) o = o[x] ??= {}; o[u] = v; } };
  const leer = async (r: string) => r.split('/').reduce((a: any, k) => a?.[k], db) ?? null;
  const pedir = async (u: string, o: any) => { urls.push(u); const s = fallo(u); if (s) return new Response('x', { status: s });
    if (u.endsWith('/token')) { expect(o.headers.Authorization).toBe('ApiKey K'); return new Response('T\n'); } expect(o.headers.Authorization).toBe('Bearer T');
    if (u.includes('/search/')) { const q = new URL(u).searchParams, i = Number(q.get('start')); return new Response(JSON.stringify(lista.slice(i, i + Number(q.get('limit'))))); } return new Response('PK-fit'); };
  return { db, urls, corre: (x = {}) => traer({ clave: 'K', uid: 'u', leer, poner, pedir, espera: async () => {}, ...x }) };
}
describe('traer de Garmin', () => {
  it('baja solo las salidas en bici, con su archivo', async () => { const m = montar([act(3), act(2, { typeKey: 'running', parentTypeId: 17 }), act(1)]), r = await m.corre(); expect(r).toMatchObject({ nuevas: 2, completo: true, error: null }); expect(Object.keys(m.db.garmin.u.salidas)).toEqual(['1', '3']); expect(Buffer.from(m.db.garminFit.u[3], 'base64').toString()).toBe('PK-fit'); expect(m.db.garmin.u.salidas[3]).toEqual({ nombre: 'S3', inicio: Date.UTC(2026, 11, 27, 8, 1, 2), fit: true }); });
  it('historial largo: por partes, y después solo mira lo nuevo', async () => {
    const l = Array.from({ length: 130 }, (_, i) => act(1000 - i)), m = montar(l); expect(await m.corre({ maxPorVez: 60 })).toMatchObject({ nuevas: 60, completo: false }); expect(await m.corre({ maxPorVez: 60 })).toMatchObject({ nuevas: 60, completo: false }); expect(await m.corre({ maxPorVez: 60 })).toMatchObject({ nuevas: 10, completo: true });
    l.unshift(act(2000)); m.urls.length = 0; expect(await m.corre()).toMatchObject({ nuevas: 1, completo: true }); m.urls.length = 0; expect(await m.corre()).toMatchObject({ nuevas: 0 }); expect(m.urls.filter((u) => u.includes('/search/'))).toHaveLength(1);
  });
  it('una actividad sin archivo no frena el resto ni se repite', async () => { const m = montar([act(2), act(1)], (u) => (u.endsWith('activity/2') ? 404 : undefined)); expect(await m.corre()).toMatchObject({ nuevas: 1, saltadas: 1 }); expect(m.db.garmin.u.salidas[2]).toMatchObject({ fit: false, int: 1 }); for (const n of [1, 1, 0, 0]) expect(await m.corre()).toMatchObject({ nuevas: 0, saltadas: n, completo: true, total: 2 }); });
  it('un fallo pasajero se recupera en la consulta siguiente', async () => { let mal = true; const m = montar([act(2), act(1)], (u) => (mal && u.endsWith('activity/2') ? 500 : undefined)); await m.corre(); mal = false; expect(await m.corre()).toMatchObject({ nuevas: 1 }); expect(m.db.garmin.u.salidas[2]).toEqual({ nombre: 'S2', inicio: expect.any(Number), fit: true }); });
  it('sabe cuántas hay en total desde el principio, y si Garmin frena sigue donde estaba', async () => { const l = Array.from({ length: 120 }, (_, i) => act(500 - i)); let k = 0; const m = montar(l, (u) => (u.includes('/download') && ++k > 30 ? 429 : undefined)); expect(await m.corre()).toMatchObject({ nuevas: 30, total: 120, completo: false, error: 'limite' }); expect(m.db.garmin.u.estado.total).toBe(120); k = -999; expect(await m.corre()).toMatchObject({ nuevas: 90, total: 120, completo: true, error: null }); l.unshift(act(900)); expect(await m.corre()).toMatchObject({ nuevas: 1, total: 121 }); });
  it('quien ya tenía el historial sin contar vuelve a mirar la lista entera', async () => { const m = montar(Array.from({ length: 60 }, (_, i) => act(100 - i))); await m.corre(); delete m.db.garmin.u.estado.total; delete m.db.garmin.u.salidas[41]; expect(await m.corre()).toMatchObject({ nuevas: 1, total: 60 }); });
  it.each([[401, 'clave'], [429, 'limite'], [500, 'garmin']])('error %i se dice y conserva lo traído', async (s, c) => { const m = montar([act(1)]); await m.corre(); const f = montar([act(2), act(1)], (u) => (u.includes('/search/') || (s === 401 && u.endsWith('token')) ? s : undefined)); expect((await f.corre()).error).toBe(c); expect(f.db.garmin.u.estado.error).toBe(c); });
  it('tipos y fechas', () => { expect(esBici(act(1, { typeKey: 'indoor_cycling' }))).toBe(true); expect(esBici(act(1, { typeKey: 'walking', parentTypeId: 17 }))).toBe(false); expect(inicioDe({ startTimeGMT: '2026-12-27T08:01:02.0' })).toBe(Date.UTC(2026, 11, 27, 8, 1, 2)); expect(inicioDe({})).toBeNull(); });
});
