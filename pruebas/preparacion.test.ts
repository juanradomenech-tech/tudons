import { expect, it } from 'vitest';
import { cambiaPico, cumplido, exige, picoDe, situacion, tocaba } from '../src/lib/preparacion';
import { cargas } from '../src/lib/forma';
import { NORMAL, planear } from '../src/lib/pico';
import { crearRecorrido } from '@tudons/core';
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

it('compara lo que pide el evento con lo más que se ha hecho en seis semanas', () => {
  const n = 201, ele = Array.from({ length: n }, (_, i) => (i < 50 ? 100 : i < 100 ? 100 + (i - 50) * 12 : i < 150 ? 700 - (i - 100) * 12 : 100)), r = crearRecorrido(ele.map((e, i) => ({ lat: 41 + i * 0.0018, lon: 2, ele: e })) as never), ev = { id: 'e', nombre: 'E', fecha: dia(76), salida: '08:00', zona: 'Europe/Madrid', modalidad: 'marcha', objetivoMin: 240, recorrido: r, puntos: [] } as never;
  const con = (i: number, h: number, m: number, p: number) => ({ id: `x${i}`, inicio: (z - i * D) / 1000, resumen: { marcha: h * 3600, desnivel: m, puertos: p ? [{ seg: p * 60 }] : [] } }) as unknown as Salida, l = exige(ev, [con(3, 2, 300, 12), con(9, 3, 150, 0), con(60, 6, 3000, 90)], z);
  expect(l.map((x) => x.k)).toEqual(['horas', 'subida', 'puerto']); expect(l[0]).toMatchObject({ pide: 4, tiene: 3 }); expect(l[1].tiene).toBe(300); expect(l[1].pide).toBeGreaterThan(400); expect(l[2].tiene).toBe(12); expect(l[2].pide).toBeGreaterThan(12);
});
it('dice cuánto del plan se ha hecho, también los días sin salir', () => {
  const y = { ...yo, pico: { ...yo.pico, desde: dia(-30) } }, x = { ss, cs, yo: y, evs: [], w: null, modelo: NORMAL }, c = cumplido(x, dia(0))!;
  expect(c.dias).toBe(7); expect(c.tocaba).toBeGreaterThan(0); expect(c.hecho).toBeCloseTo(6 * 56.25, 0); expect(c.previsto).toBeGreaterThan(0); expect(c.real).toBeGreaterThan(0); expect(cumplido({ ...x, yo: { ...yo, pico: { ...yo.pico, desde: dia(-2) } } }, dia(0))).toBeNull();
});
