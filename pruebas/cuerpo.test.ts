import { describe, expect, it } from 'vitest';
import { cruce, cuerpoDias } from '../src/lib/forma42';
import type { DatosWhoop } from '../src/lib/whoop';
const D = 864e5, z = new Date(2026, 11, 29, 7).getTime();
/** 40 noches normales; `raro` cambia las que se quiera (0 es la última). */
const w = (raro: Record<number, { vfc: number; rep: number; dur: number }> = {}, n = 40): DatosWhoop => ({ dias: Object.fromEntries(Array.from({ length: n }, (_, i) => { const q = raro[i] ?? { vfc: 40 + (i % 5) - 2, rep: 55 + (i % 3) - 1, dur: 400 + (i % 4) * 10 }; return [`d${i}`, { c: { ini: z - i * D - 9 * 36e5 }, r: { vfc: q.vfc, rep: q.rep }, s: { ini: z - i * D - 7 * 36e5, fin: z - i * D, dur: q.dur } }]; })) });
const mala = { vfc: 25, rep: 66, dur: 270 }, buena = { vfc: 60, rep: 49, dur: 480 }, hoy = '2026-12-29';
describe('cómo responde el cuerpo', () => {
  it('compara con lo normal de cada uno', () => { expect(cuerpoDias(w()).get(hoy)!.como).toBe('normal'); expect(cuerpoDias(w({ 0: mala, 1: mala, 2: mala })).get(hoy)).toMatchObject({ como: 'mal', rep: [66, expect.closeTo(55.8, 0)] }); expect(cuerpoDias(w({ 0: buena, 1: buena, 2: buena })).get(hoy)!.como).toBe('bien'); });
  it('una mala noche de hace dos días no manda sobre la última', () => { expect(cuerpoDias(w({ 2: mala })).get(hoy)!.v).toBeGreaterThan(cuerpoDias(w({ 0: mala })).get(hoy)!.v); expect(cuerpoDias(w({ 2: mala })).get(hoy)!.como).not.toBe('mal'); });
  it('no usa noches futuras ni opina con pocas', () => { const a = cuerpoDias(w()).get('2026-12-26'), b = cuerpoDias(w({ 0: mala, 1: mala })).get('2026-12-26'); expect(a).toEqual(b); expect(cuerpoDias(w({}, 9)).size).toBe(0); expect(cuerpoDias(null).size).toBe(0); expect(cuerpoDias(w()).size).toBe(30); });
  it('junta carga y cuerpo', () => { expect(cruce('cargado', 'bien')).toBe('cargado_bien'); });
});
