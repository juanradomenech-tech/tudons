import { describe, expect, it } from 'vitest';
import { agruparNoches, type Fase, type Muestra } from '@tudons/core';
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
});
