import { describe, expect, it } from 'vitest';
import { cimas, hasta } from '../src/lib/comparaciones';
import { anterior, destacado, fiel, informe, lema, periodo, periodos, racha } from '../src/lib/informe';
import type { IndiceDia } from '../src/lib/indiceTudons';
import type { Salida } from '../src/lib/salidas';
const sal = (dia: string, km: number, r: Partial<Salida['resumen']> = {}, hora = '09:30'): Salida => ({ id: dia + hora, nombre: `Salida ${dia}`, inicio: new Date(`${dia}T${hora}:00`).getTime() / 1000, trazo: {} as Salida['trazo'], resumen: { distanciaKm: km, desnivel: km * 20, marcha: km * 144, velMedia: 25, mejores: {}, puertos: [], ...r } }) as unknown as Salida;
const ix = (dia: string, v: number): IndiceDia => ({ dia, v, partes: { sueno: { v, datos: [] } }, avisos: [], rodado: false });
const ids = (h: string) => periodos(h).map((p) => p.id);
describe('periodos del informe', () => {
  it('2026 solo tiene el año', () => { expect(ids('2026-12-31')).toEqual([]); expect(ids('2027-01-01')).toEqual(['2026']); });
  it('el mes en marcha sale desde el día 2; el trimestre, cuando acaba', () => { expect(ids('2027-01-02')).toEqual(['2027-01', '2026']); expect(ids('2027-03-31')).toEqual(['2027-03', '2027-02', '2027-01', '2026']); expect(ids('2027-04-01')).toEqual(['2027-T1', '2027-03', '2027-02', '2027-01', '2026']); expect(ids('2028-01-01').slice(0, 3)).toEqual(['2027', '2027-T4', '2027-12']); });
  it('la portada enseña el último cerrado, el más largo', () => { expect(destacado('2027-01-20')!.id).toBe('2026'); expect(destacado('2027-02-01')!.id).toBe('2027-01'); expect(destacado('2027-04-01')!.id).toBe('2027-T1'); });
  it('fechas y periodo anterior', () => { expect(periodo('2027-02', '2027-02-10')).toMatchObject({ a: '2027-02-01', b: '2027-02-28', curso: true }); expect(anterior(periodo('2027-T1', '2027-05-01')!)).toEqual({ a: '2026-10-01', b: '2026-12-31' }); expect(anterior(periodo('2027-01', '2027-05-01')!)).toEqual({ a: '2026-12-01', b: '2026-12-31' }); for (const x of ['2025', '2027-13', '2027-T5', 'x', '2027-06']) expect(periodo(x, '2027-05-01')).toBeNull(); });
});
describe('informe', () => {
  const p = periodo('2027-01', '2027-02-10')!, ss = [sal('2026-12-10', 200), sal('2026-12-12', 30), sal('2026-12-13', 30), sal('2027-01-05', 50), sal('2027-01-06', 80, { mejores: { 1200: 250 } as never }, '07:10'), sal('2027-01-07', 40), sal('2027-02-03', 300)];
  const x = informe({ p, ss, cs: [], w: null, idx: [ix('2026-12-31', 20), ix('2027-01-05', 60), ix('2027-01-06', 80), ix('2027-01-07', 70), ix('2027-02-01', 99)], hoy: '2027-02-10' })!;
  it('solo cuenta lo del periodo', () => { expect(x.total).toMatchObject({ n: 3, km: 170, m: 3400, dias: 3 }); expect(x.antes!.km).toBe(260); expect(x.barras).toHaveLength(31); expect(x.barras[5].km).toBe(80); });
  it('hazañas', () => { const h = Object.fromEntries(x.hazanas.map((z) => [z.k, z])); expect(h.larga).toMatchObject({ v: 80, dia: '2027-01-06' }); expect(h.larga.record).toBeUndefined(); expect(h.w20).toMatchObject({ v: 250, record: true }); expect(h.racha.v).toBe(3); expect(h.madruga.v).toBe(430); expect(h.mes).toBeUndefined(); });
  it('índice: media, mejor, peor y días a 70', () => expect(x.indice).toMatchObject({ n: 3, media: 70, sobre: 2, desde: '2027-01-05', mejor: { v: 80 }, peor: { v: 60 }, antes: null }));
  it('en marcha no se compara con un mes entero', () => expect(informe({ p: periodo('2027-02', '2027-02-10')!, ss, cs: [], w: null, idx: [], hoy: '2027-02-10' })!.antes).toBeNull());
  it('sin datos, null; los ejemplos no cuentan', () => expect(informe({ p, ss: [{ ...sal('2027-01-05', 50), ejemplo: true }], cs: [], w: null, idx: [], hoy: '2027-02-10' })).toBeNull());
  it('lema y racha', () => { expect(lema(x)).toBe('cuestas'); expect(racha(['2027-01-31', '2027-02-01', '2027-02-02', '2027-02-02', '2027-02-05'])).toEqual({ n: 3, fin: '2027-02-02' }); expect(racha([])).toBeNull(); });
  it('el puerto que más repite', () => { const q = (lat: number, seg: number) => ({ s: ss[0], q: { ini: [lat, -0.3], fin: [lat + 0.05, -0.3], seg } as never }); expect(fiel([q(38.6, 900), q(38.6005, 800), q(38.601, 950), q(38.9, 100)])).toMatchObject({ n: 3, q: { seg: 800 } }); expect(fiel([q(38.6, 900), q(38.9, 1)])).toBeNull(); });
});
it('comparaciones', () => { expect(hasta(100)).toBeNull(); expect(hasta(9351)).toMatchObject({ ciudad: 'Ciudad de México' }); expect(hasta(20100)).toHaveProperty('vueltas'); expect(cimas(188083)!.v).toBeCloseTo(21.25, 1); expect(cimas(4000)!.k).toBe('teide'); expect(cimas(900)).toBeNull(); });
