import { describe, expect, it } from 'vitest';
// @ts-ignore: función de servidor en JavaScript
import { desconectar, direccion, terminar, sinPlaza, traerWhoop } from '../functions/whoop.js';
import { diaDe, entrenoDe } from '../src/lib/whoop';
const T0 = Date.UTC(2026, 11, 27, 18), iso = (d: number) => new Date(T0 - d * 864e5).toISOString();
const ciclo = (i: number) => ({ id: 1000 - i, start: iso(i + 1), end: i ? iso(i) : null, score: { strain: 9.5, kilojoule: 9000 }, step_count: 8000 });
const datos = () => ({ cycle: Array.from({ length: 60 }, (_, i) => ciclo(i)), recovery: [{ cycle_id: 1000, score: { recovery_score: 71, resting_heart_rate: 48, hrv_rmssd_milli: 61.2 } }, { cycle_id: 999, score_state: 'PENDING_SCORE' }],
  'activity/sleep': [{ cycle_id: 1000, nap: false, start: iso(1), end: iso(0.7), score: { sleep_performance_percentage: 88, stage_summary: { total_light_sleep_time_milli: 14400000, total_slow_wave_sleep_time_milli: 5400000, total_rem_sleep_time_milli: 5400000 } } }, { id: 'n1', cycle_id: 999, nap: true, score: { stage_summary: { total_light_sleep_time_milli: 1200000 } } }],
  'activity/workout': [{ id: 'aa-1', start: iso(0.4), end: iso(0.3), sport_name: 'cycling', score: { strain: 12.1, average_heart_rate: 141, max_heart_rate: 172, zone_durations: { zone_two_milli: 600000 } } }] }) as Record<string, any[]>;
function montar(d = datos(), fallo: (u: string) => number | undefined = () => undefined) {
  const db: any = {}, urls: string[] = [], cuerpos: string[] = []; let k = 0; const sinCuerpo = !!fallo('body');
  const poner = async (c: any) => { for (const [r, v] of Object.entries(c)) { expect(JSON.stringify(v) === undefined).toBe(false); const p = r.split('/'), u = p.pop()!; let o = db; for (const x of p) o = o[x] ??= {}; if (v === null) delete o[u]; else o[u] = v; } };
  const leer = async (r: string) => r.split('/').reduce((a: any, x) => a?.[x], db) ?? null;
  const pedir = async (u: string, o: any) => { urls.push(`${o?.method ?? 'GET'} ${u}`); const s = fallo(u); if (s) return new Response('{}', { status: s });
    if (u.endsWith('/token')) { cuerpos.push(o.body); k++; return new Response(JSON.stringify({ access_token: `a${k}`, refresh_token: `r${k}`, expires_in: 3600 })); }
    expect(o.headers.Authorization).toBe(`Bearer ${db.servidor.whoop.u.a}`); if (u.endsWith('/access')) return new Response(null, { status: 204 }); if (u.endsWith('/body')) return new Response(JSON.stringify({ height_meter: 1.7, weight_kilogram: 58, max_heart_rate: 180 }), { status: sinCuerpo ? 403 : 200 });
    const x = new URL(u), l = d[x.pathname.replace('/developer/v2/', '')], i = Number(x.searchParams.get('nextToken') ?? 0); return new Response(JSON.stringify({ records: l.slice(i, i + 25), next_token: i + 25 < l.length ? String(i + 25) : null })); };
  const o = { uid: 'u', id: 'ID', secreto: 'SE', leer, poner, pedir, ahora: () => T0, espera: async () => {} }; return { db, urls, cuerpos, o };
}
describe('WHOOP', () => {
  it('la dirección pide solo lectura y no lleva el secreto', () => { const u = new URL(direccion('ID', 'abcd1234')); expect(u.searchParams.get('scope')).toBe('offline read:recovery read:cycles read:sleep read:workout read:body_measurement'); expect(u.searchParams.get('state')).toBe('abcd1234'); expect(u.href).not.toMatch(/secret/); });
  it('conecta, trae todas las páginas y completa el año después', async () => {
    const m = montar(); expect(await terminar(m.o, 'COD')).toMatchObject({ ciclos: 60, entrenos: 1, completo: false, error: null }); expect(m.cuerpos[0]).toContain('code=COD');
    const w = m.db.whoop.u; expect(w.dias[1000]).toMatchObject({ c: { esf: 9.5, kj: 9000, pas: 8000 }, r: { p: 71, vfc: 61.2 }, s: { dur: 420, rend: 88 } }); expect(w.dias[999]).toEqual({ c: expect.anything() }); expect(w.entrenos['aa-1']).toMatchObject({ med: 141, max: 172, z: [0, 0, 600, 0, 0, 0] });
    expect(w.cuerpo).toEqual({ alt: 1.7, peso: 58, max: 180 }); expect(w.siestas.n1.dur).toBe(20);
    m.urls.length = 0; expect(await traerWhoop(m.o)).toMatchObject({ completo: true }); expect(m.urls[0]).toContain('2012-01-01'); m.urls.length = 0; await traerWhoop(m.o); expect(decodeURIComponent(m.urls[0])).toContain('2026-12-20');
  });
  it('sin permiso para las medidas, sigue; y una versión vieja vuelve a traer todo', async () => { const m = montar(datos(), (u) => (u === 'body' ? 1 : undefined)); expect((await terminar(m.o, 'C')).error).toBeNull(); expect(m.db.whoop.u.cuerpo).toBeUndefined(); m.db.whoop.u.estado = { completo: true }; m.urls.length = 0; await traerWhoop(m.o); expect(m.urls[0]).toContain('2012-01-01'); });
  it('renueva la clave caducada y guarda la nueva antes de usarla', async () => { const m = montar(); await terminar(m.o, 'C'); m.db.servidor.whoop.u.exp = T0; expect((await traerWhoop(m.o)).error).toBeNull(); expect(m.cuerpos[1]).toContain('refresh_token=r1'); expect(m.db.servidor.whoop.u.r).toBe('r2'); });
  it('lo borrado en WHOOP desaparece, y lo antiguo se conserva', async () => { const d = datos(), m = montar(d); await terminar(m.o, 'C'); await traerWhoop(m.o); m.db.whoop.u.entrenos.viejo = { ini: T0 - 400 * 864e5 }; d['activity/workout'] = []; await traerWhoop(m.o); expect(Object.keys(m.db.whoop.u.entrenos)).toEqual(['viejo']); });
  it.each([[401, 'permiso'], [429, 'limite'], [500, 'whoop']])('error %i se dice y conserva los datos', async (s, c) => { let mal = false; const m = montar(datos(), (u) => (mal && u.includes('/v2/') ? s : undefined)); await terminar(m.o, 'C'); mal = true; expect((await traerWhoop(m.o)).error).toBe(c); expect(m.db.whoop.u.estado.error).toBe(c); expect(m.db.whoop.u.dias[1000]).toBeTruthy(); });
  it('un código malo no deja nada guardado', async () => { const m = montar(datos(), (u) => (u.endsWith('/token') ? 400 : undefined)); await expect(terminar(m.o, 'X')).rejects.toMatchObject({ codigo: 'permiso' }); expect(m.db).toEqual({}); });
  it('desconectar retira el permiso y borra todo, aunque WHOOP falle', async () => { let mal = false; const m = montar(datos(), () => (mal ? 500 : undefined)); await terminar(m.o, 'C'); await desconectar(m.o); expect(m.urls.at(-1)).toMatch(/^DELETE .*user\/access$/); expect(m.db.whoop.u).toBeUndefined(); await terminar(m.o, 'C'); mal = true; await desconectar(m.o); expect(m.db.servidor.whoop.u).toBeUndefined(); });
  it('une cada salida con su entreno y su día', () => {
    const s = { inicio: 1000, resumen: { total: 3600 } } as any, w = { entrenos: { a: { ini: 990e3, fin: 4700e3, med: 140 }, b: { ini: 4000e3, fin: 9000e3, med: 90 } }, dias: { 1: { c: { ini: 1, fin: 5000e3 }, r: { p: 70 } }, 2: { c: { ini: 5000e3 }, r: { p: 10 } } } };
    expect(entrenoDe(w, s)?.med).toBe(140); expect(diaDe(w, s)?.r?.p).toBe(70); expect(entrenoDe({ entrenos: { b: w.entrenos.b } }, s)).toBeNull(); expect(entrenoDe(null, s)).toBeNull();
  });
});
describe('plazas de WHOOP', () => { const o = (n: number, uid = 'nueva') => ({ uid, leer: async () => Object.fromEntries(Array.from({ length: n }, (_, i) => [`u${i}`, {}])) });
  it('la persona 11 no entra; quien ya estaba puede volver', async () => { expect(await sinPlaza(o(9))).toBe(false); expect(await sinPlaza(o(10))).toBe(true); expect(await sinPlaza(o(10, 'u3'))).toBe(false); expect(await sinPlaza({ uid: 'x', leer: async () => null })).toBe(false); }); });
