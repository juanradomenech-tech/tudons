import { describe, expect, it } from 'vitest';
import { banda, indices } from '../src/lib/indiceTudons';
import type { Carga } from '../src/lib/forma';
import type { DatosWhoop, DiaWhoop } from '../src/lib/whoop';
const D = 864e5, HOY = '2026-12-29', H = Date.parse(`${HOY}T00:00Z`), AHORA = H + 18 * 36e5;
const datos = (cambia: (n: number, d: DiaWhoop) => void = () => {}, n = 45): DatosWhoop => ({ dias: Object.fromEntries(Array.from({ length: n }, (_, k) => { const s = k % 2 ? 1 : -1, d: DiaWhoop = { c: { ini: H - k * D - 2 * 36e5 }, r: { p: 60, vfc: 40 + 2 * s, rep: 50 + s, o2: 96, piel: 34 }, s: { ini: H - k * D - 2 * 36e5, fin: H - k * D + 6 * 36e5, dur: 420 + 15 * s, prof: 90, rem: 90, rend: 80, resp: 15, nec: 460 } }; cambia(k, d); return [`d${k}`, d]; })) });
const cargas = (v: (n: number) => number, n = 100): Carga[] => Array.from({ length: n }, (_, k) => ({ t: H - k * D + 10 * 36e5, v: v(k), estimada: false })).filter((c) => c.v > 0);
const normal = cargas((k) => (k === 0 ? 0 : k % 2 ? 80 : 0)), hoyDe = (cs: Carga[], w: DatosWhoop) => { const l = indices(cs, w, HOY, AHORA, 14); return l[l.length - 1]; };
describe('Índice Tudons', () => {
  it('un día habitual ronda 70', () => { const x = hoyDe(normal, datos()); expect(x.dia).toBe(HOY); expect(x.v).toBeGreaterThan(60); expect(x.v).toBeLessThan(80); expect(banda(x.v)).toBe('habitual'); });
  it('dos malas noches lo bajan y dos buenas lo suben', () => { const mal = datos((k, d) => { if (k < 2) { d.r!.vfc = 28; d.r!.rep = 57; d.s!.dur = 300; d.s!.rend = 60; } }), bien = datos((k, d) => { if (k < 2) { d.r!.vfc = 52; d.r!.rep = 46; d.s!.dur = 480; d.s!.rend = 92; } }); const a = hoyDe(normal, mal).v, b = hoyDe(normal, datos()).v, c = hoyDe(normal, bien).v; expect(a).toBeLessThan(50); expect(c).toBeGreaterThan(b + 5); });
  it('una salida dura lo baja el mismo día', () => { const antes = hoyDe(normal, datos()), tras = hoyDe([...normal, { t: H + 9 * 36e5, v: 250, estimada: false }], datos()); expect(antes.rodado).toBe(false); expect(tras.rodado).toBe(true); expect(tras.v).toBeLessThan(antes.v - 4); });
  it('las señales fuera de lo suyo restan', () => { const x = hoyDe(normal, datos((k, d) => { if (k === 0) { d.r!.piel = 35.5; d.s!.resp = 17; } })); expect(x.avisos).toEqual(expect.arrayContaining(['piel', 'resp'])); expect(x.v).toBeLessThan(hoyDe(normal, datos()).v); });
  it('con pocas noches no se inventa nada, y sin carga basta el cuerpo', () => { expect(indices(normal, datos(undefined, 8), HOY, AHORA)).toEqual([]); const x = hoyDe([], datos()); expect(x.partes.carga).toBeUndefined(); expect(x.v).toBeGreaterThan(0); expect(indices(normal, null, HOY, AHORA)).toEqual([]); });
  it('si aún no ha llegado la noche de hoy usa la de ayer, pero no una más vieja', () => { const sin = (n: number) => { const w = datos(); for (let k = 0; k < n; k++) delete w.dias![`d${k}`]; return w; }; expect(hoyDe(normal, sin(1)).dia).toBe(HOY); expect(indices(normal, sin(2), HOY, AHORA).some((x) => x.dia === HOY)).toBe(false); });
  it('el pasado no sabe lo que vino después', () => { const a = indices(normal, datos(), HOY, AHORA, 14).slice(0, 10), b = indices(normal, datos((k, d) => { if (k === 0) { d.r!.vfc = 20; d.r!.p = 10; } }), HOY, AHORA, 14).slice(0, 10); expect(b).toEqual(a); });
});
