import { expect, it } from 'vitest';
import { cambiaPico, picoDe, situacion, tocaba } from '../src/lib/preparacion';
import { cargas } from '../src/lib/forma';
import { NORMAL, planear } from '../src/lib/pico';
import type { Salida } from '../src/lib/salidas';
const D = 864e5, z = new Date(2026, 11, 28, 9).getTime(), dia = (n: number) => new Date(Date.UTC(2026, 11, 28) + n * D).toISOString().slice(0, 10);
const sal = (i: number, o: { w?: number; h?: number; hora?: number } = {}) => ({ id: `s${i}${o.hora ?? ''}`, inicio: (z - i * D) / 1000 + (o.hora ?? 0) * 3600, resumen: { wNorm: o.w ?? 150, marcha: (o.h ?? 1) * 3600 } }) as unknown as Salida;
const ss = Array.from({ length: 200 }, (_, i) => i).filter((i) => i % 7 !== 3).map((i) => sal(i)), cs = cargas(ss, 200), yo = { peso: null, fcMax: null, ftp: 200, pico: { fecha: '2027-03-14', libres: [], horas: null } };
it('dice cómo se llegaba, cuánto movió la salida y si fue más dura de lo habitual', () => {
  const dura = sal(0, { h: 2 }), l = [...ss.filter((s) => s.id !== 's0'), dura], c = cargas(l, 200), x = situacion({ ss: l, cs: c }, dura)!;
  expect(x.carga / x.media!.v).toBeCloseTo(2, 5); expect(x.despues!.fatiga - x.antes!.fatiga).toBeCloseTo((x.carga - x.antes!.fatiga) / 7, 6); expect(x.despues!.forma).toBeGreaterThan(x.antes!.forma); expect(x.dia.n).toBe(1);
});
it('junta las salidas del mismo día y no cuenta lo que vino después', () => { const l = [...ss, sal(9, { hora: 5 })], c = cargas(l, 200), s = l.find((q) => q.id === 's11')!, x = situacion({ ss: l, cs: c }, s)!, y = situacion({ ss: l.filter((q) => q.inicio <= s.inicio), cs: c.filter((q) => q.t <= s.inicio * 1000) }, s)!; expect(x.antes).toEqual(y.antes); expect(x.despues!.forma).toBe(y.despues!.forma); expect(situacion({ ss: l, cs: c }, l.at(-1)!)!.dia.n).toBe(2); });
it('sin vatios, la carga se marca como estimada', () => { const s = sal(0, { w: NaN }), l = [...ss.filter((q) => q.id !== 's0'), s]; expect(situacion({ ss: l, cs: cargas(l, 200) }, s)).toMatchObject({ estimada: true }); });
it('lo que tocaba sale de antes de la salida, no de lo hecho', () => {
  const a = tocaba({ ss, cs, yo, evs: [], w: null, modelo: NORMAL }, dia(0))!, dura = [...ss.filter((s) => s.id !== 's0'), sal(0, { h: 5 })], b = tocaba({ ss: dura, cs: cargas(dura, 200), yo, evs: [], w: null, modelo: NORMAL }, dia(0))!;
  expect(a.tipo).toBe(b.tipo); expect(a.carga).toBe(b.carga); expect(planear({ cs: cs.filter((c) => c.t < z), porHora: 56.25, usual: 6, hoy: dia(0), pico: yo.pico })!.dias[0].tipo).toBe(a.d0.tipo);
  expect(tocaba({ ss, cs, yo, evs: [], w: null, modelo: NORMAL }, dia(-1))).toBeNull(); // entonces aún no había plan
});
it('guarda los planes de antes al cambiarlos', () => {
  const p1 = { fecha: '2027-03-14', libres: [1], horas: null }, p2 = cambiaPico(p1, { fecha: '2027-05-01', libres: [], horas: 9 }, '2027-02-01'), p3 = cambiaPico(p2, { ...p2, horas: 8 }, '2027-02-01');
  expect(picoDe(p2, '2027-01-10')).toMatchObject({ fecha: '2027-03-14', libres: [1] }); expect(picoDe(p2, '2027-02-01')).toMatchObject({ fecha: '2027-05-01' }); expect(picoDe(p2, '2026-12-27')).toBeNull(); expect(p3.antes).toHaveLength(1); expect(p3.horas).toBe(8); expect(cambiaPico(null, p1, '2027-02-01').antes).toEqual([]);
});
