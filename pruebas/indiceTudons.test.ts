import { describe, expect, it } from 'vitest';
import { banda, indices, recetaBuena, type Receta } from '../src/lib/indiceTudons';
import { leeTension, sueleTension, type Toma } from '../src/lib/tension';
import type { Carga } from '../src/lib/forma';
import type { DatosWhoop, DiaWhoop } from '../src/lib/whoop';
/** Inventada: la de verdad no está en el código. */
const Q: Receta = { p: { corazon: 1, recuperacion: 1, constantes: 1, sueno: 1, carga: 1 }, e: { forma: 1, fatiga: 1, frescura: 1, pasos: 1 }, sube: 10, baja: 25, resta: 4, tope: 12 };
const D = 864e5, HOY = '2026-12-29', H = Date.parse(`${HOY}T00:00Z`), AHORA = H + 18 * 36e5;
const datos = (cambia: (n: number, d: DiaWhoop) => void = () => {}, n = 45): DatosWhoop => ({ dias: Object.fromEntries(Array.from({ length: n }, (_, k) => { const s = k % 2 ? 1 : -1, d: DiaWhoop = { c: { ini: H - k * D - 2 * 36e5 }, r: { p: 60, vfc: 40 + 2 * s, rep: 50 + s, o2: 96, piel: 34 }, s: { ini: H - k * D - 2 * 36e5, fin: H - k * D + 6 * 36e5, dur: 420 + 15 * s, prof: 90, rem: 90, rend: 80, resp: 15, nec: 460 } }; cambia(k, d); return [`d${k}`, d]; })) });
const cargas = (v: (n: number) => number, n = 100): Carga[] => Array.from({ length: n }, (_, k) => ({ t: H - k * D + 10 * 36e5, v: v(k), estimada: false })).filter((c) => c.v > 0);
const normal = cargas((k) => (k === 0 ? 0 : k % 2 ? 80 : 0)), hoyDe = (cs: Carga[], w: DatosWhoop) => { const l = indices(cs, w, HOY, AHORA, Q, 14); return l[l.length - 1]; };
describe('Índice Tudons', () => {
  it('un día habitual ronda 70', () => { const x = hoyDe(normal, datos()); expect(x.dia).toBe(HOY); expect(x.v).toBeGreaterThan(60); expect(x.v).toBeLessThan(80); expect(banda(x.v)).toBe('habitual'); });
  it('dos malas noches lo bajan y dos buenas lo suben', () => { const mal = datos((k, d) => { if (k < 2) { d.r!.vfc = 28; d.r!.rep = 57; d.s!.dur = 300; d.s!.rend = 60; } }), bien = datos((k, d) => { if (k < 2) { d.r!.vfc = 52; d.r!.rep = 46; d.s!.dur = 480; d.s!.rend = 92; } }); const a = hoyDe(normal, mal).v, b = hoyDe(normal, datos()).v, c = hoyDe(normal, bien).v; expect(a).toBeLessThan(b - 12); expect(c).toBeGreaterThan(b + 5); });
  it('una salida dura lo baja el mismo día', () => { const antes = hoyDe(normal, datos()), tras = hoyDe([...normal, { t: H + 9 * 36e5, v: 250, estimada: false }], datos()); expect(antes.rodado).toBe(false); expect(tras.rodado).toBe(true); expect(tras.v).toBeLessThan(antes.v - 4); });
  it('una constante lejos de lo suyo lo baja; dentro de lo suyo no lo mueve', () => { const x = hoyDe(normal, datos((k, d) => { if (k === 0) { d.r!.piel = 35.5; d.s!.resp = 17; } })), b = hoyDe(normal, datos()); expect(b.partes.constantes!.v).toBe(70); expect(x.partes.constantes!.v).toBeLessThan(40); expect(x.v).toBeLessThan(b.v); });
  it('forma, fatiga y frescura cuentan: más carga esta semana cansa', () => { const x = hoyDe(normal, datos()), y = hoyDe(cargas((k) => (k === 0 ? 0 : k < 8 ? 160 : k % 2 ? 80 : 0)), datos()); expect(x.partes.carga!.datos.map((d) => d.k)).toEqual(['forma', 'fatiga', 'frescura']); expect(y.partes.carga!.v).toBeLessThan(x.partes.carga!.v - 10); });
  it('muchos más pasos de lo habitual cuentan como carga; a medio día no se da por hecho', () => { const con = (ayer: number, hoy: number) => datos((k, d) => { d.c!.pas = k === 0 ? hoy : k === 1 ? ayer : 8000 + (k % 2 ? 200 : -200); if (k > 0) d.c!.fin = d.c!.ini! + D; }), p = (w: DatosWhoop) => hoyDe(normal, w).partes.carga!; expect(p(con(20000, 500)).v).toBeLessThan(p(con(8000, 500)).v); expect(p(con(8000, 500)).datos.at(-1)).toMatchObject({ k: 'pasos', v: 8000 }); expect(p(con(8000, 15000)).datos.at(-1)!.v).toBe(15000); });
  it('sin receta válida no se calcula', () => { expect(recetaBuena(Q)).toBe(true); for (const x of [null, {}, { ...Q, p: { corazon: 1 } }, { ...Q, sube: 'x' }]) expect(recetaBuena(x)).toBe(false); });
  it('con pocas noches no se inventa nada, y sin carga basta el cuerpo', () => { expect(indices(normal, datos(undefined, 8), HOY, AHORA, Q)).toEqual([]); const x = hoyDe([], datos()); expect(x.partes.carga).toBeUndefined(); expect(x.v).toBeGreaterThan(0); expect(indices(normal, null, HOY, AHORA, Q)).toEqual([]); });
  it('si aún no ha llegado la noche de hoy usa la de ayer, pero no una más vieja', () => { const sin = (n: number) => { const w = datos(); for (let k = 0; k < n; k++) delete w.dias![`d${k}`]; return w; }; expect(hoyDe(normal, sin(1)).dia).toBe(HOY); expect(indices(normal, sin(2), HOY, AHORA, Q).some((x) => x.dia === HOY)).toBe(false); });
  it('el pasado no sabe lo que vino después', () => { const a = indices(normal, datos(), HOY, AHORA, Q, 14).slice(0, 10), b = indices(normal, datos((k, d) => { if (k === 0) { d.r!.vfc = 20; d.r!.p = 10; } }), HOY, AHORA, Q, 14).slice(0, 10); expect(b).toEqual(a); });
});
describe('tensión', () => {
  it('lee números e intervalos', () => { expect(leeTension('118')).toBe(118); expect(leeTension('115-121')).toBe(118); expect(leeTension(' 70 – 76 ')).toBe(73); for (const x of ['', 'abc', '121-115', '999', '12']) expect(leeTension(x)).toBeNull(); });
  it('lo habitual no mezcla aparatos ni cuenta la última', () => { const l: Toma[] = Array.from({ length: 9 }, (_, k) => ({ dia: `d${k}`, s: k ? 120 : 150, d: 80, de: 'whoop' })); expect(sueleTension(l)).toEqual({ s: 120, d: 80 }); expect(sueleTension([{ ...l[0], de: 'brazo' }, ...l.slice(1)])).toBeNull(); });
});
