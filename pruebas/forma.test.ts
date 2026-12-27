import { describe, expect, it } from 'vitest';
import { cargas, diaDespues, forma, semanas } from '../src/lib/forma';
const A = new Date(2026, 11, 27, 20).getTime(), D = 864e5;
const s = (d: number, w = 150, h = 1.5): any => ({ inicio: (A - d * D) / 1000 - 3600, resumen: { marcha: h * 3600, wNorm: w } });
/** 40 días normales; `cambia` altera los que se quiera. */
const cuerpo = (cambia: (i: number) => any = () => ({})) => ({ dias: Object.fromEntries(Array.from({ length: 40 }, (_, i) => { const x = cambia(i), fin = A - i * D - 12 * 36e5; return [i, { c: { ini: fin - 8 * 36e5, ...(i ? { fin: fin + 16 * 36e5 } : {}) }, r: { p: x.p ?? 60, vfc: x.vfc ?? 40 + (i % 5), rep: x.rep ?? 50 + (i % 3) }, s: { fin, dur: x.dur ?? 420 } }]; })) });
const igual = Array.from({ length: 40 }, (_, i) => s(i)), cs = cargas(igual, 200), mal = (f: any) => f.senales.filter((x: any) => x.mal).map((x: any) => x.k);
describe('forma', () => {
  it('sin nada raro no avisa; con buena recuperación anima', () => { expect(forma(cs, cuerpo(), A)).toMatchObject({ nivel: 'normal' }); expect(forma(cs, cuerpo((i) => (i ? {} : { p: 80 })), A)!.nivel).toBe('aprieta'); });
  it('una recuperación en rojo basta para aflojar', () => { const f = forma(cs, cuerpo((i) => (i ? {} : { p: 21 })), A)!; expect([f.nivel, mal(f)]).toEqual(['afloja', ['rec']]); });
  it('una sola señal pide calma; dos, aflojar', () => { const una = forma(cs, cuerpo((i) => (i < 7 ? { dur: 340 } : {})), A)!; expect([una.nivel, mal(una)]).toEqual(['calma', ['sueno']]); const dos = forma(cs, cuerpo((i) => (i < 7 ? { vfc: 30, rep: 58 } : {})), A)!; expect([dos.nivel, mal(dos)]).toEqual(['afloja', ['vfc', 'rep']]); });
  it('más carga de la habitual: calma si el cuerpo va bien, aflojar si no', () => { const c = cargas([...igual, s(1, 200, 4), s(3, 200, 4)], 200); expect(forma(c, cuerpo(), A)!.nivel).toBe('calma'); expect(forma(c, cuerpo((i) => (i < 7 ? { rep: 58 } : {})), A)!.nivel).toBe('afloja'); });
  it('mejor variabilidad o menos pulso nunca es una señal mala', () => { expect(mal(forma(cs, cuerpo((i) => (i < 7 ? { vfc: 70, rep: 42 } : {})), A)!)).toEqual([]); });
  it('con pocos datos calla en vez de inventar', () => { expect(forma(cs, null, A)).toBeNull(); const w = cuerpo(); w.dias = Object.fromEntries(Object.entries(w.dias).slice(0, 9)); expect(forma(cs.slice(0, 5), w, A)!.senales.map((x) => x.k)).toEqual(['rec']); const viejo = cuerpo(); viejo.dias = Object.fromEntries(Object.entries(viejo.dias).slice(5)); expect(forma(cs, viejo, A)).toBeNull(); });
  it('carga: una hora al FTP son 100 puntos, y sin vatios se estima', () => { const c = cargas([...igual.slice(0, 5).map((x) => ({ ...x, resumen: { marcha: 3600, wNorm: 200 } })), s(9, NaN, 2)], 200); expect(c[0].v).toBeCloseTo(100); expect(c[5]).toMatchObject({ estimada: true }); expect(c[5].v).toBeCloseTo(200); expect(cargas(igual, null)).toEqual([]); });
  it('semanas de lunes a domingo', () => { const q = semanas(cs, igual, cuerpo(), 3, A); expect(new Date(q[0].ini).getDay()).toBe(1); expect(q[0].fin - q[0].ini).toBe(7 * D); expect(q[1].seg).toBe(7 * 5400); expect(q[1].rec).toBe(60); });
  it('día después: separa días duros y libres', () => { const l = Array.from({ length: 38 }, (_, i) => i).filter((i) => i % 2).map((i) => s(i, i % 4 === 1 ? 220 : 120)), w = cuerpo((i) => ({ p: (i + 1) % 2 && (i + 1) % 4 === 1 ? 40 : 70 })); const r = diaDespues(cargas(l, 200), w)!; expect(r.duros).toBeLessThan(r.libres); expect(diaDespues([], null)).toBeNull(); });
});
