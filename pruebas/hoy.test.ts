import { describe, expect, it } from 'vitest';
import { esfuerzoDe, noche, recomienda } from '../src/lib/hoy';
const D = 864e5, H = 36e5, mes = 11;
/** Jueves 31 de diciembre de 2026, a la hora que se diga. */
const A = (h: number, m = 0, d = 31) => new Date(2026, mes, d, h, m).getTime();
/** Se levanta a las 7:00 entre semana y a las 9:00 en fin de semana; esfuerzo alto los días con bici (pares). */
const w = (s: any = {}): any => ({ dias: Object.fromEntries(Array.from({ length: 40 }, (_, i) => { const d = new Date(2026, mes, 31 - i), f = [0, 6].includes(d.getDay()), fin = d.setHours(f ? 9 : 7, 0, 0, 0); return [i, { c: { ini: fin - 8 * H, ...(i ? { fin: fin + 16 * H } : {}), esf: i % 2 ? 6 + (i % 3) : 14 + (i % 3) }, s: { fin, dur: 420, nec: 540, ef: 90, ...s } }]; })) });
const cs = Array.from({ length: 20 }, (_, i) => ({ t: A(11) - 2 * i * D, v: 100 })) as any, base = { cs, w: w(), nivel: 'normal' as const, plan: null, faltan: null, ahora: A(9) };
describe('para hoy', () => {
  it('sin plan, una parte de su día normal según cómo está', () => {
    const r = (nivel: any, x: any = {}) => recomienda({ ...base, nivel, ...x })!; expect(r('normal')).toMatchObject({ tipo: 'fondo', carga: 90, min: [80, 110] }); expect(r('calma')).toMatchObject({ tipo: 'suave', carga: 55 }); expect(r('afloja')).toMatchObject({ tipo: 'suave', carga: 35 }); expect(r('aprieta').carga).toBe(115);
    expect(r('aprieta', { faltan: 1 })).toMatchObject({ tipo: 'suave', carga: 55 }); expect(r('normal', { faltan: 0 })).toMatchObject({ tipo: 'evento', min: null }); expect(r('normal', { cs: cs.slice(0, 3) })).toBeNull();
  });
  it('con plan manda el plan', () => { expect(recomienda({ ...base, plan: { tipo: 'calidad', carga: 80, min: 60, cambio: null } })).toMatchObject({ tipo: 'calidad', carga: 80, min: [50, 70] }); expect(recomienda({ ...base, plan: { tipo: 'descanso', carga: 0, min: 0, cambio: null } })).toMatchObject({ tipo: 'descanso', min: null }); });
  it('el esfuerzo sale de sus días parecidos', () => { const bici = esfuerzoDe(100, cs, w(), A(9))!, nada = esfuerzoDe(0, cs, w(), A(9))!; expect(bici[0]).toBeGreaterThanOrEqual(14); expect(nada[1]).toBeLessThanOrEqual(8); expect(esfuerzoDe(400, cs, w(), A(9))).toBeNull(); expect(esfuerzoDe(100, cs, null, A(9))).toBeNull(); });
});
describe('esta noche', () => {
  const hm = (x: number) => { const d = new Date(x); return [d.getDate(), d.getHours(), d.getMinutes()]; };
  it('de día calla y de noche dice a qué hora acostarse', () => { expect(noche(w(), A(20, 59))).toBeNull(); expect(noche(w(), A(9))).toBeNull(); expect(noche(null, A(22))).toBeNull(); const n = noche(w({ nec: 480 }), A(21, 5))!; expect(hm(n.arriba)).toEqual([1, 7, 0]); expect(hm(n.cama)).toEqual([31, 22, 5]); expect(n.quedan).toBeNull(); });
  it('si ya no da tiempo, dice lo que dormiría', () => { const n = noche(w(), A(23, 0))!; expect(hm(n.cama)).toEqual([31, 21, 0]); expect(n.quedan).toBe(432); const m = noche(w(), A(1, 0, 32))!; expect(hm(m.arriba)).toEqual([1, 7, 0]); expect(m.quedan).toBe(324); });
  it('en fin de semana y con evento cambia la hora', () => { const v = A(22, 0, 32); expect(hm(noche(w(), v)!.arriba)).toEqual([2, 9, 0]); const e = noche(w(), v, new Date(2027, 0, 2, 10, 30).getTime())!; expect([hm(e.arriba), e.evento]).toEqual([[2, 8, 0], true]); expect(noche(w(), v, new Date(2027, 0, 2, 17).getTime())!.evento).toBe(false); });
});
