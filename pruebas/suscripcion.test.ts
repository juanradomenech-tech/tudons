import 'reflect-metadata';
import * as x509 from '@peculiar/x509';
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-ignore: funciones del servidor, en JavaScript
import { activar, avisoApple, comprobar, marcaDe } from '../functions/suscripcion.js';
import { estadoDe, marcaDe as marcaApp } from '../src/lib/suscripcion';
const alg = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' } as const, DIA = 864e5, OH = '1.2.840.113635.100.6.11.1', OI = '1.2.840.113635.100.6.2.1';
const cert = (n: string, de: string, k: CryptoKeyPair, firma: CryptoKey, oid?: string, fin = 30) => x509.X509CertificateGenerator.create({ serialNumber: String(Math.floor(Math.random() * 1e9)), subject: `CN=${n}`, issuer: `CN=${de}`, notBefore: new Date(Date.now() - 40 * DIA), notAfter: new Date(Date.now() + fin * DIA), signingAlgorithm: alg, publicKey: k.publicKey, signingKey: firma, extensions: oid ? [new x509.Extension(oid, false, new Uint8Array([5, 0]))] : [] });
let R: any, I: any, H: any, V: any, S: any, kh: CryptoKeyPair, ks: CryptoKeyPair, raiz: Buffer;
beforeAll(async () => { x509.cryptoProvider.set(globalThis.crypto); const g = () => crypto.subtle.generateKey(alg, true, ['sign', 'verify']) as Promise<CryptoKeyPair>, kr = await g(), ki = await g(); kh = await g(); ks = await g(); R = await cert('R', 'R', kr, kr.privateKey); I = await cert('I', 'R', ki, kr.privateKey, OI); H = await cert('H', 'I', kh, ki.privateKey, OH); V = await cert('V', 'I', kh, ki.privateKey, OH, -1); S = await cert('S', 'I', kh, ki.privateKey); raiz = Buffer.from(R.rawData); });
const firma = async (x: object, l = [H, I, R], k = kh) => { const u = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url'), h = u({ alg: 'ES256', x5c: l.map((c) => Buffer.from(c.rawData).toString('base64')) }), p = u(x); return `${h}.${p}.${Buffer.from(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k.privateKey, Buffer.from(`${h}.${p}`))).toString('base64url')}`; };
const T0 = Date.now(), tx = (x = {}) => ({ bundleId: 'com.juanradomenech.tudons', productId: 'tudons.anual', originalTransactionId: '200', expiresDate: T0 + 365 * DIA, signedDate: T0, environment: 'Production', appAccountToken: marcaDe('ana'), ...x });
/** Base de datos de mentira. */
function base(ini: Record<string, any> = {}) { const d: Record<string, any> = { 'usuarios/ana/nombre': 'Ana', 'usuarios/eva/nombre': 'Eva', ...ini }; return { d, raiz: async () => raiz, leer: async (p: string) => d[p] ?? null, poner: async (c: object) => { Object.assign(d, c); }, cambia: async (p: string, f: (v: any) => any) => (d[p] = f(d[p] ?? null)) }; }
const falla = (p: Promise<unknown>, c: string) => expect(p).rejects.toMatchObject({ codigo: c });
describe('compras de Apple', () => {
  it('solo vale lo que firma Apple', async () => {
    expect(comprobar(await firma(tx()), raiz).originalTransactionId).toBe('200'); const [h, , s] = (await firma(tx())).split('.');
    expect(() => comprobar(`${h}.${Buffer.from(JSON.stringify(tx({ expiresDate: T0 * 2 }))).toString('base64url')}.${s}`, raiz)).toThrow('firma'); expect(() => comprobar('hola', raiz)).toThrow('formato'); expect(() => comprobar(null, raiz)).toThrow('formato');
    for (const [l, k, c] of [[[H, I, H], kh, 'raiz'], [[S, I, R], kh, 'certificado'], [[V, I, R], kh, 'certificado'], [[H, I, R], ks, 'firma']] as const) { const j = await firma(tx(), l as any, k); expect(() => comprobar(j, raiz)).toThrow(c); }
  });
  it('una compra queda en su cuenta, con hasta cuándo', async () => { const b = base(); expect(await activar(b, 'ana', await firma(tx()))).toEqual({ hasta: T0 + 365 * DIA }); expect(b.d['suscripciones/ana']).toMatchObject({ producto: 'tudons.anual', renueva: true, entorno: 'real' }); expect(b.d['servidor/compras/200']).toBe('ana'); });
  it('no vale para otra cuenta, otra app ni otro producto', async () => { await falla(activar(base(), 'eva', await firma(tx())), 'otra-cuenta'); await falla(activar(base({ 'servidor/compras/200': 'ana' }), 'eva', await firma(tx({ appAccountToken: undefined }))), 'otra-cuenta'); await falla(activar(base(), 'ana', await firma(tx({ bundleId: 'x' }))), 'otra-app'); await falla(activar(base(), 'ana', await firma(tx({ productId: 'x' }))), 'producto'); const b = base({ 'servidor/compras/200': 'vieja' }); await activar(b, 'eva', await firma(tx({ appAccountToken: undefined }))); expect(b.d['servidor/compras/200']).toBe('eva'); });
  it('renovar, cancelar y devolver; un aviso antiguo no pisa a uno nuevo', async () => {
    const b = base(), av = async (t: object, r: object | null, tipo = 'DID_RENEW') => avisoApple(b, { signedPayload: await firma({ notificationType: tipo, data: { signedTransactionInfo: await firma(t), ...(r ? { signedRenewalInfo: await firma(r) } : {}) } }) }); await activar(b, 'ana', await firma(tx()));
    expect(await av(tx({ expiresDate: T0 + 730 * DIA, signedDate: T0 + 1000 }), { autoRenewStatus: 1 })).toEqual({ tipo: 'DID_RENEW', hecho: true }); expect(b.d['suscripciones/ana'].hasta).toBe(T0 + 730 * DIA);
    await av(tx({ signedDate: T0 + 500 }), { autoRenewStatus: 0 }); expect(b.d['suscripciones/ana']).toMatchObject({ hasta: T0 + 730 * DIA, renueva: true });
    await av(tx({ expiresDate: T0 + 730 * DIA, signedDate: T0 + 1000 }), { autoRenewStatus: 0, signedDate: T0 + 2000 }, 'DID_CHANGE_RENEWAL_STATUS'); expect(b.d['suscripciones/ana'].renueva).toBe(false);
    await av(tx({ revocationDate: T0 + 3000, signedDate: T0 + 3000 }), null, 'REFUND'); expect(b.d['suscripciones/ana']).toMatchObject({ hasta: T0 + 3000, renueva: false });
  });
  it('conserva lo que puso Juanra a mano y no guarda nada de cuentas borradas', async () => { const b = base({ 'suscripciones/ana': { siempre: true } }); await activar(b, 'ana', await firma(tx())); expect(b.d['suscripciones/ana'].siempre).toBe(true); const c = base({ 'servidor/compras/200': 'borrada' }); expect(await avisoApple(c, { signedPayload: await firma({ notificationType: 'DID_RENEW', data: { signedTransactionInfo: await firma(tx()) } }) })).toEqual({ tipo: 'DID_RENEW', hecho: false }); expect(c.d['suscripciones/borrada']).toBeUndefined(); expect(await avisoApple(c, { signedPayload: await firma({ notificationType: 'TEST', data: {} }) })).toEqual({ tipo: 'TEST', hecho: false }); });
  it('los días ganados no se pierden al suscribirse ni se cuentan dos veces', async () => {
    const b = base({ 'suscripciones/ana': { alta: 1, extra: T0 + 20 * DIA } }); await activar(b, 'ana', await firma(tx())); expect(b.d['suscripciones/ana']).toMatchObject({ guardado: 20 }); expect(b.d['suscripciones/ana'].extra).toBeUndefined();
    const c = base({ 'suscripciones/ana': { alta: 1, hasta: T0 - 12 * DIA, guardado: 30 } }); await activar(c, 'ana', await firma(tx({ purchaseDate: T0 }))); expect(c.d['suscripciones/ana'].guardado).toBe(18);
    await activar(c, 'ana', await firma(tx({ purchaseDate: T0, signedDate: T0 + 5 }))); expect(c.d['suscripciones/ana'].guardado).toBe(18);
    const v = base({ 'suscripciones/ana': { alta: 1, extra: T0 + 20 * DIA } }); await activar(v, 'ana', await firma(tx({ expiresDate: T0 - DIA }))); expect(v.d['suscripciones/ana']).toMatchObject({ extra: T0 + 20 * DIA }); expect(v.d['suscripciones/ana'].guardado).toBeUndefined();
  });
  it('la app y el servidor calculan la misma marca', async () => { expect(await marcaApp('ana')).toBe(marcaDe('ana')); expect(marcaDe('ana')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/); });
});
describe('quién puede usar Tudons', () => {
  const on = { activa: true, desde: T0 - 100 * DIA }, e = (a: any, s: any, c = true) => estadoDe(a, s, c, T0);
  it('apagado, nadie nota nada', () => { for (const a of [null, {}, { activa: false }]) for (const c of [true, false]) expect(e(a, null, c)).toEqual({ tipo: 'apagada', puede: true }); expect(e(null, { probar: true, alta: T0 }).tipo).toBe('gratis'); });
  it('30 días gratis desde el alta, o desde que se enciende si ya estaba', () => { expect(e(on, null, false)).toMatchObject({ tipo: 'sinCuenta', puede: false }); expect(e(on, { alta: T0 })).toMatchObject({ tipo: 'gratis', dias: 30, puede: true }); expect(e(on, { alta: T0 - 29.5 * DIA })).toMatchObject({ dias: 1, puede: true }); expect(e(on, { alta: T0 - 30 * DIA })).toEqual({ tipo: 'fin', puede: false }); expect(e({ activa: true, desde: T0 }, { alta: T0 - 300 * DIA })).toMatchObject({ dias: 30, puede: true }); });
  it('pagada, con un día de margen, y la cuenta que nunca paga', () => { const v = { alta: T0 - 99 * DIA }; expect(e(on, { ...v, hasta: T0 + DIA, producto: 'tudons.anual', renueva: false })).toMatchObject({ tipo: 'pagada', plan: 'anual', renueva: false, puede: true }); expect(e(on, { ...v, hasta: T0 - DIA / 2 }).puede).toBe(true); expect(e(on, { ...v, hasta: T0 - 2 * DIA }).puede).toBe(false); expect(e(on, { ...v, siempre: true })).toMatchObject({ tipo: 'siempre', puede: true }); });
});
