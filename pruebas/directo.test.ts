import { describe, expect, it } from 'vitest';
import { aUtc, crearRecorrido, crearSeguidor, desempaquetarRecorrido, empaquetar, enKm, estadoVisto, movilEspanol, preverPaso, repartirTiempo, simular, telefono, type Posicion } from '@tudons/core';
import { en, recta } from './generar';
const r = crearRecorrido(recta(20000, (m) => 100 + Math.min(300, m * 0.03)));
const pos = (x: Partial<Posicion> = {}): Posicion => ({ lat: 40, lon: -1, km: 5, t: 1e6, ini: 0, estado: 'marcha', fuera: false, ...x });
describe('estado que ve el seguidor', () => {
  it('distingue parado, sin señal y llegada', () => {
    expect(estadoVisto(null, 0)).toBe('espera'); expect(estadoVisto(pos(), 1e6 + 60_000)).toBe('marcha'); expect(estadoVisto(pos({ estado: 'parado' }), 1e6)).toBe('parado');
    expect(estadoVisto(pos({ estado: 'parado' }), 1e6 + 130_000)).toBe('sinSenal'); expect(estadoVisto(pos({ estado: 'meta' }), 9e9)).toBe('meta');
  });
});
describe('hora estimada', () => {
  it('siguiendo el plan, el intervalo contiene la hora real y se estrecha', () => {
    const T = 3600, plan = repartirTiempo(r, T), en2 = (km: number) => preverPaso(r, T, pos({ km, t: plan(km) * 1000 }), 20)!;
    for (const km of [2, 8, 15]) { const x = en2(km); expect(x.min).toBeLessThan(T * 1000); expect(x.max).toBeGreaterThan(T * 1000); }
    expect(en2(15).max - en2(15).min).toBeLessThan(en2(2).max - en2(2).min);
  });
  it('si va más lento, llega más tarde; lo pasado no se estima', () => {
    const plan = repartirTiempo(r, 3600), x = preverPaso(r, 3600, pos({ km: 10, t: plan(10) * 1300 }), 20)!; expect(x.min).toBeGreaterThan(3600_000); expect(preverPaso(r, 3600, pos({ km: 10 }), 9)).toBeNull();
  });
});
describe('posición en directo', () => {
  it('sigue una salida simulada hasta la meta', () => {
    const s = simular(r, 2400, [8]), sigue = crearSeguidor(r); const v = s.lecturas.map((l) => sigue(l.lat, l.lon, l.seg * 1000)!);
    expect(v.some((p) => p.estado === 'parado' && Math.abs(p.km - 8) < 0.1)).toBe(true); expect(v.at(-1)!.estado).toBe('meta'); expect(v.at(-1)!.km).toBe(r.distanciaKm);
  });
  it('fuera del recorrido conserva el último km y lo dice; no acepta lecturas viejas', () => {
    const s = crearSeguidor(r), a = enKm(r, 1); s(a.lat, a.lon, 1000); const f = en(1100, 500); const x = s(f.lat, f.lon, 11000)!; expect(x.fuera).toBe(true); expect(x.km).toBeCloseTo(1, 1); expect(s(a.lat, a.lon, 5000)).toBeNull();
  });
});
describe('datos', () => {
  it('el recorrido viaja sin cambiar', () => { const t = empaquetar(r), x = desempaquetarRecorrido(t); expect(x.km).toHaveLength(r.km.length); expect(x.lat[500]).toBeCloseTo(r.lat[500], 4); expect(x.lon[500]).toBeCloseTo(r.lon[500], 4); expect(x.ele[500]).toBeCloseTo(r.ele[500], 1); expect(x.km[500]).toBeCloseTo(r.km[500], 3); expect(t.length / r.km.length).toBeLessThan(14); });
  it.each([['600 12 34 56', '+34600123456'], ['+34 712-34-56-78', '+34712345678'], ['0033 6 12 34 56 78', '+33612345678'], ['+1 (415) 555-0100', '+14155550100'], ['12345', null], ['hola', null], ['+0123456789', null]])('invitar a %s', (a, b) => expect(telefono(a)).toBe(b));
  it.each([['600 12 34 56', '+34600123456'], ['+34 712345678', '+34712345678'], ['912345678', null], ['+33612345678', null], ['60012345', null]])('móvil %s', (a, b) => expect(movilEspanol(a)).toBe(b));
  it('hora local a UTC, en invierno y verano', () => { expect(aUtc('2027-01-10', '08:00', 'Europe/Madrid')).toBe(Date.UTC(2027, 0, 10, 7)); expect(aUtc('2027-07-10', '08:00', 'Europe/Madrid')).toBe(Date.UTC(2027, 6, 10, 6)); expect(aUtc('2027-03-28', '08:00', 'Europe/Madrid')).toBe(Date.UTC(2027, 2, 28, 6)); });
});
