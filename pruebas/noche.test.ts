import { describe, expect, it } from 'vitest';
import { agruparNoches, curvaPulso, elegirPulso, diasDelMes, elegirSerie, repartoCien, type Fase, type Muestra } from '@tudons/core';
const N = Date.UTC(2026, 11, 27, 23), M = 60_000;
/** Tramos seguidos: [fase, minutos]. */
const serie = (f: string, t0: number, l: [Fase, number][]): Muestra[] => l.map(([fase, m]) => { const x = { ini: t0, fin: t0 + m * M, fase, fuente: f }; t0 = x.fin; return x; });
const A = serie('Reloj', N, [['lig', 60], ['prof', 26], ['lig', 90], ['rem', 40], ['des', 5], ['lig', 60]]);
describe('noches de Apple Salud', () => {
  it('suma cada fase y ordena los tramos', () => { const [n] = agruparNoches([...A].reverse()); expect(n.min).toEqual({ lig: 210, prof: 26, rem: 40, des: 5 }); expect(n.dormido).toBe(276); expect([n.ini, n.fin]).toEqual([N, N + 281 * M]); expect(n.tramos).toHaveLength(6); });
  it('dos fuentes de la misma noche no se mezclan ni suman', () => { const r = agruparNoches([...A, ...serie('WHOOP', N - 5 * M, [['lig', 200], ['prof', 80]])]); expect(r).toHaveLength(1); expect(r[0].fuente).toBe('Reloj'); expect(r[0].dormido).toBe(276); });
  it('cada fuente sirve para la noche que solo tiene ella', () => { const r = agruparNoches([...A, ...serie('WHOOP', N - 24 * 60 * M, [['lig', 200], ['prof', 80]])]); expect(r.map((n) => n.fuente)).toEqual(['Reloj', 'WHOOP']); });
  it('solapes y repetidos no cuentan dos veces', () => { const [n] = agruparNoches([...A, ...A]); expect(n.dormido).toBe(276); });
  it('una siesta no es una noche, y una noche partida sigue siendo una', () => { expect(agruparNoches(serie('Reloj', N, [['lig', 40]]))).toEqual([]); const r = agruparNoches([...A, ...serie('Reloj', A[5].fin + 50 * M, [['lig', 60]])]); expect(r).toHaveLength(1); expect(r[0].dormido).toBe(336); });
  it('sin datos', () => expect(agruparNoches([])).toEqual([]));
  it('una pulsera que no guarda fases también da la noche, pero gana quien las tiene', () => {
    const w = serie('WHOOP', N, [['dor' as Fase, 200], ['des', 10], ['dor' as Fase, 220]]), [n] = agruparNoches(w); expect(n).toMatchObject({ fuente: 'WHOOP', sinFases: true, dormido: 420, tramos: [], min: { des: 10, lig: 0 } });
    const r = agruparNoches([...w, ...A]); expect(r).toHaveLength(1); expect(r[0].fuente).toBe('Reloj'); expect(r[0].sinFases).toBeUndefined();
  });
});
describe('de qué aparato es cada medida', () => {
  const D = 864e5, H = Date.UTC(2026, 11, 28), s = (fuente: string, apple: boolean, ...hace: number[]) => ({ fuente, apple, dias: hace.map((d) => [H - d * D, 50] as [number, number]) });
  it('Apple si está al día; si no, el dato más reciente', () => { expect(elegirSerie([s('WHOOP', false, 0, 1), s('Reloj', true, 3)], H)!.fuente).toBe('Reloj'); expect(elegirSerie([s('Reloj', true, 200), s('Oura', false, 5), s('WHOOP', false, 0)], H)!.fuente).toBe('WHOOP'); expect(elegirSerie([s('Reloj', true, 200)], H)!.fuente).toBe('Reloj'); });
  it('sin valores no hay medida', () => { expect(elegirSerie([], H)).toBeNull(); expect(elegirSerie([{ fuente: 'x', dias: [[H, 0]] }], H)).toBeNull(); });
});
describe('el mes noche a noche', () => {
  const n = (dia: string, lig: number) => ({ dia, min: { des: 10, rem: 60, lig, prof: 60 } });
  it('un hueco por día y, si hay dos noches, la más larga', () => { const r = diasDelMes([n('2026-12-01', 200), n('2026-12-03', 30), n('2026-12-03', 240), n('2026-11-30', 200)], '2026-12'); expect(r).toHaveLength(31); expect(r[0].n?.min.lig).toBe(200); expect(r[1].n).toBeNull(); expect(r[2].n?.min.lig).toBe(240); expect(diasDelMes([], '2028-02')).toHaveLength(29); });
  it('los porcentajes suman 100', () => { expect(repartoCien([57, 132, 202, 104])).toEqual([11, 27, 41, 21]); expect(repartoCien([1, 1, 1]).reduce((a, b) => a + b)).toBe(100); expect(repartoCien([0, 0])).toEqual([0, 0]); });
});

describe('pulso de la noche', () => {
  const fin = N + 480 * M, p = (f: (i: number) => number, hay = (_: number) => true) => Array.from({ length: 96 }, (_, i): [number, number] => [N + i * 5 * M, f(i)]).filter((_, i) => hay(i));
  it('da mínimo, media y hora, y una lectura suelta mala no crea un pico', () => { const c = curvaPulso([...p((i) => (i >= 48 && i < 52 ? 45 : 55)), [N + 60 * M, 200], [N + 61 * M, 0]], N, fin)!; expect(c.min).toEqual([N + 245 * M, 45]); expect(Math.max(...c.trozos.flat().map((x) => x[1]))).toBe(55); expect(c.media).toBeCloseTo(54.6, 1); expect(c.trozos).toHaveLength(1); });
  it('parte la línea donde no se midió, y sin media noche no hay curva', () => { expect(curvaPulso(p(() => 50, (i) => i < 40 || i > 55), N, fin)!.trozos).toHaveLength(2); expect(curvaPulso(p(() => 50, (i) => i < 30), N, fin)).toBeNull(); expect(curvaPulso([], N, fin)).toBeNull(); });
  it('usa el reloj si midió la noche; si no, el otro, sin mezclarlos', () => { const w = { fuente: 'WHOOP', puntos: p(() => 60) }, a = { fuente: 'Reloj', apple: true, puntos: p(() => 50) }; expect(elegirPulso([w, a], N, fin)).toMatchObject({ fuente: 'Reloj', curva: { media: 50 } }); expect(elegirPulso([w, { ...a, puntos: a.puntos.slice(0, 5) }], N, fin)).toMatchObject({ fuente: 'WHOOP', curva: { media: 60 } }); expect(elegirPulso([], N, fin)).toBeNull(); });
});
