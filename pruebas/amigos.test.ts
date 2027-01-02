import { describe, expect, it } from 'vitest';
// @ts-ignore: funciones del servidor, en JavaScript
import { codigo, finGratis, mirar, premio, regala, usar } from '../functions/amigos.js';
import { estadoDe } from '../src/lib/suscripcion';
import { codigoBien, limpiaCodigo } from '../src/lib/amigos';
const D = 864e5, T = Date.now(), F = (n: number) => `${n}`.padStart(64, 'a'), on = { activa: true, desde: T - 400 * D };
/** Base de datos de mentira, por rutas. */
function base(ini: Record<string, any> = {}) {
  const r: any = {}, pon = (p: string, v: any) => { const k = p.split('/'), u = k.pop()!; let o = r; for (const x of k) o = o[x] ??= {}; if (v === null || v === undefined) delete o[u]; else o[u] = v; }, coge = (p: string) => p.split('/').reduce((a, k) => a?.[k], r) ?? null;
  for (const [p, v] of Object.entries({ 'usuarios/juan': { nombre: 'Juan Pérez' }, 'usuarios/ana': { nombre: 'Ana Gil' }, 'suscripciones/juan': { alta: T - 100 * D }, 'suscripciones/ana': { alta: T - D }, 'ajustes/suscripcion': on, ...ini })) pon(p, v);
  return { r, coge, leer: async (p: string) => coge(p), poner: async (c: object) => Object.entries(c).forEach(([p, v]) => pon(p, v)), cambia: async (p: string, f: (v: any) => any) => { const v = f(coge(p)); pon(p, v); return v ?? null; } };
}
const falla = (p: Promise<unknown>, c: string) => expect(p).rejects.toMatchObject({ codigo: c });
describe('recomendar Tudons', () => {
  it('cada persona tiene un código, siempre el mismo', async () => { const b = base(), { codigo: c } = await codigo(b, 'juan'); expect(codigoBien(c)).toBe(true); expect((await codigo(b, 'juan')).codigo).toBe(c); expect(await mirar(b, ` ${c.toLowerCase()} `)).toEqual({ nombre: 'Juan' }); expect(limpiaCodigo(`${c.slice(0, 3)}-${c.slice(3).toLowerCase()}`)).toBe(c); });
  it('el mes llega con la cuenta confirmada y la primera salida, una sola vez', async () => {
    const b = base(), { codigo: c } = await codigo(b, 'juan'); await usar(b, 'ana', c, T); expect(b.coge('amigos/ana/invitado')).toEqual({ por: 'Juan' }); expect(b.coge('amigos/juan/premios')).toBeNull();
    expect(await premio(b, 'ana', F(1), false, T)).toEqual({ falta: 'confirmar' }); await falla(premio(b, 'ana', 'x', true, T), 'salida'); expect(await premio(b, 'ana', F(1), true, T)).toEqual({ hecho: true }); expect(await premio(b, 'ana', F(2), true, T)).toEqual({ hecho: true });
    expect(Object.values(b.coge('amigos/juan/premios'))).toEqual([{ t: T, nombre: 'Ana', dias: 30 }]); expect(b.coge('suscripciones/juan').extra).toBe(T + 30 * D); expect(b.coge('suscripciones/ana')).toEqual({ alta: T - D }); // el amigo tiene sus 30 días de siempre
  });
  it('no vale invitarse, un código inventado, otra cuenta que ya existía ni cambiar de padrino', async () => {
    const b = base({ 'usuarios/eva': { nombre: 'Eva' } }), c = (await codigo(b, 'juan')).codigo, e = (await codigo(b, 'eva')).codigo;
    await falla(usar(b, 'juan', c, T), 'propio'); await falla(usar(b, 'ana', 'AAAAAA', T), 'codigo'); await falla(usar(b, 'ana', { x: 1 } as any, T), 'codigo'); await falla(usar(b, 'ana', c, T + 20 * D), 'viejo'); await falla(usar(base({ 'servidor/codigos/ABCDEF': 'juan', 'suscripciones/ana': null }), 'ana', 'ABCDEF', T), 'espera');
    await usar(b, 'ana', c, T); await usar(b, 'ana', c, T); await falla(usar(b, 'ana', e, T), 'ya'); expect(await premio(b, 'eva', F(3), true, T)).toEqual({});
  });
  it('el mismo archivo no sirve para dos cuentas, y como mucho seis meses al año', async () => {
    const b = base(), c = (await codigo(b, 'juan')).codigo;
    for (let k = 0; k < 8; k++) { await b.poner({ [`usuarios/a${k}`]: { nombre: `A${k}` }, [`suscripciones/a${k}`]: { alta: T } }); await usar(b, `a${k}`, c, T); }
    await premio(b, 'a0', F(0), true, T); expect(await premio(b, 'a1', F(0), true, T)).toEqual({ falta: 'salida' }); for (let k = 1; k < 8; k++) await premio(b, `a${k}`, F(k), true, T + k);
    expect(Object.values(b.coge('amigos/juan/premios')).map((p: any) => p.dias).sort()).toEqual([0, 0, 30, 30, 30, 30, 30, 30]); expect(b.coge('suscripciones/juan').extra).toBe(T + 180 * D);
  });
  it('si quien invitó ya borró su cuenta, no se guarda nada suyo', async () => { const b = base(), c = (await codigo(b, 'juan')).codigo; await usar(b, 'ana', c, T); await b.poner({ 'usuarios/juan': null, 'suscripciones/juan': null, 'amigos/juan': null }); expect(await premio(b, 'ana', F(1), true, T)).toEqual({ hecho: true }); expect(b.coge('suscripciones/juan')).toBeNull(); expect(b.coge('amigos/juan')).toBeNull(); await falla(mirar(b, c), 'codigo'); });
  it('en la prueba se suma al final; sin suscripción, desde hoy; y si paga, se guarda', () => {
    expect(regala({ alta: T - 10 * D }, on.desde, T).extra).toBe(T + 50 * D); expect(regala({ alta: 1 }, on.desde, T).extra).toBe(T + 30 * D); expect(regala(regala({ alta: 1 }, on.desde, T), on.desde, T).extra).toBe(T + 60 * D);
    const p = regala({ alta: 1, hasta: T + 9 * D }, on.desde, T); expect(p).toEqual({ alta: 1, hasta: T + 9 * D, guardado: 30 }); const e = (v: any, t: number) => estadoDe(on, v, true, t);
    expect(e(p, T)).toMatchObject({ tipo: 'pagada', guardado: 30 }); expect(e(p, T + 20 * D)).toMatchObject({ tipo: 'gratis', dias: 19 }); expect(e(p, T + 40 * D).tipo).toBe('fin'); expect(regala(p, on.desde, T + 20 * D)).toEqual({ alta: 1, hasta: T + 9 * D, extra: T + 69 * D });
    for (const v of [p, { alta: T }, { alta: 1, extra: T + 3 * D }, regala(p, on.desde, T + 20 * D)]) { const x = T + 15 * D, f = finGratis(v, on.desde, x); expect(e(v, x).tipo === 'gratis').toBe(f > x); }
  });
});
