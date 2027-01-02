/** Permisos, contra el emulador oficial de Firebase. Se ejecuta en GitHub Actions. */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails as no, assertSucceeds as si, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { get, ref, serverTimestamp, set, update } from 'firebase/database';
let env: RulesTestEnvironment; const E = 'evento-de-prueba-000000001', C = 'c'.repeat(36), AH = serverTimestamp();
const db = (u?: string) => (u ? env.authenticatedContext(u) : env.unauthenticatedContext()).database() as any;
const lee = (u: string | undefined, r: string) => get(r ? ref(db(u), r) : ref(db(u))), pon = (u: string | undefined, r: object) => update(ref(db(u)), r);
const evento = (x = {}) => ({ dueno: 'ana', ciclista: 'Ana', nombre: 'Marcha', fecha: '2027-01-10', salida: '08:00', zona: 'Europe/Madrid', inicio: Date.now(), chatHasta: Date.now() + 9e7, recorrido: '[1,2,3,4,5]', puntos: '[]', ...x });
const crear = (x = {}) => pon('ana', { [`eventos/${E}`]: evento(x), [`invitaciones/${E}`]: C, [`miembros/${E}/ana`]: { nombre: 'Ana', papel: 'ciclista', alta: AH }, [`misEventos/ana/${E}`]: 'ciclista' });
const unir = (u: string, c = C, papel = 'seguidor') => pon(u, { [`entradas/${E}/${u}`]: c, [`miembros/${E}/${u}`]: { nombre: u, papel, alta: AH } });
const msj = (u: string, x = {}) => ({ uid: u, nombre: u === 'ana' ? 'Ana' : u, texto: 'Hola', tipo: 'texto', t: 1, env: AH, ...x });
const P = { lat: 40, lon: -1, km: 3, t: 5, ini: 1, estado: 'marcha', fuera: false };
beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-tudons', database: { host: '127.0.0.1', port: 9000, rules: readFileSync('database.rules.json', 'utf8') } }); });
beforeEach(() => env.clearDatabase()); afterAll(() => env.cleanup());

describe('sin invitación no se ve nada', () => {
  it('ni anónimos ni otras personas', async () => {
    await si(crear()); await si(pon('ana', { [`directo/${E}`]: P }));
    for (const u of [undefined, 'eva']) for (const r of ['', 'eventos', `eventos/${E}`, `directo/${E}`, `chat/${E}`, `miembros/${E}`, `invitaciones/${E}`, `entradas/${E}`, 'usuarios/ana', 'usuarios']) await no(lee(u, r));
    await no(pon('eva', { [`directo/${E}`]: P })); await no(pon('eva', { [`eventos/${E}`]: evento({ dueno: 'eva' }) })); await no(pon(undefined, { [`chat/${E}/000000000001`]: msj('x') }));
  });
  it('no se puede entrar con otro código, ni como ciclista, ni sin código', async () => { await si(crear()); await no(unir('eva', 'x'.repeat(36))); await no(unir('eva', C, 'ciclista')); await no(pon('eva', { [`miembros/${E}/eva`]: { nombre: 'eva', papel: 'seguidor', alta: AH } })); await no(pon('eva', { [`miembros/no-existe-este-evento-1/eva`]: { nombre: 'eva', papel: 'seguidor', alta: AH } })); });
});
describe('seguidor invitado', () => {
  beforeEach(async () => { await crear(); await si(unir('eva')); });
  it('ve el directo, pero no lo cambia ni ve la invitación', async () => { await si(lee('eva', `directo/${E}`)); await si(lee('eva', `eventos/${E}`)); await no(pon('eva', { [`directo/${E}`]: P })); await no(lee('eva', `invitaciones/${E}`)); await no(pon('eva', { [`miembros/${E}/ana`]: null })); await no(pon('eva', { [`miembros/${E}/eva/papel`]: 'ciclista' })); });
  it('al quitarlo pierde el acceso y no puede volver', async () => { await si(pon('ana', { [`miembros/${E}/eva`]: null, [`vetados/${E}/eva`]: true })); for (const r of ['directo', 'chat', 'eventos']) await no(lee('eva', `${r}/${E}`)); await no(unir('eva')); await no(pon('eva', { [`vetados/${E}/eva`]: null })); });
  it('con el enlace renovado, el viejo no sirve y quien estaba sigue', async () => { await si(pon('ana', { [`invitaciones/${E}`]: 'd'.repeat(36) })); await no(unir('leo')); await si(unir('leo', 'd'.repeat(36))); await si(lee('eva', `directo/${E}`)); });
  it('puede salirse', async () => { await si(pon('eva', { [`miembros/${E}/eva`]: null })); await no(lee('eva', `chat/${E}`)); });
});
describe('chat', () => {
  const m = `chat/${E}/000000000001`; beforeEach(async () => { await crear(); await unir('eva'); await unir('leo'); });
  it('cada uno escribe con su nombre y no puede cambiar lo escrito', async () => { await si(pon('eva', { [m]: msj('eva') })); await no(pon('eva', { [m]: msj('eva', { texto: 'otro' }) })); await no(pon('leo', { [`${m}2`]: msj('eva') })); await no(pon('leo', { [`${m}2`]: msj('leo', { nombre: 'Ana' }) })); await no(pon('leo', { [`${m}2`]: msj('leo', { texto: 'x'.repeat(501) }) })); await no(pon('leo', { [`${m}2`]: msj('leo', { env: 5 }) })); });
  it('solo el ciclista manda avisos de ayuda', async () => { await no(pon('eva', { [m]: msj('eva', { tipo: 'ayuda' }) })); await si(pon('ana', { [m]: msj('ana', { tipo: 'ayuda', lat: 40, lon: -1 }) })); });
  it('borra el autor o el ciclista, nadie más', async () => { await si(pon('eva', { [m]: msj('eva') })); await no(pon('leo', { [m]: null })); await si(pon('ana', { [m]: null })); await si(pon('eva', { [m]: msj('eva') })); await si(pon('eva', { [m]: null })); });
  it('denunciar: una vez, y nadie lo lee', async () => { await si(pon('eva', { [m]: msj('eva') })); const d = { texto: 'Hola', autor: 'eva', env: AH }; await si(set(ref(db('leo'), `denuncias/${E}/000000000001/leo`), d)); await no(set(ref(db('leo'), `denuncias/${E}/000000000001/leo`), d)); await no(lee('ana', `denuncias/${E}`)); });
});
describe('plazos', () => {
  const pasar = (dias: number) => crear({ inicio: Date.now() - (dias + 1) * 864e5, chatHasta: Date.now() - dias * 864e5 });
  it('cerrado: se lee y no se escribe', async () => { await si(pasar(1)); await si(lee('ana', `chat/${E}`)); await no(pon('ana', { [`chat/${E}/000000000001`]: msj('ana') })); });
  it('a los 30 días deja de verse', async () => { await si(pasar(31)); await no(lee('ana', `chat/${E}`)); });
  it('no se puede alargar sin límite', () => no(crear({ chatHasta: Date.now() + 40 * 864e5 })));
});
describe('datos guardados en la cuenta', () => {
  const reg = (x = {}) => ({ t: 5, d: '{}', ...x }), H = 'a'.repeat(64), ficha = (d?: number) => ({ nombre: 'Ana', condiciones: 1, ...(d ? { datos: d } : {}) });
  it('solo con consentimiento, y solo su dueño', async () => {
    await si(pon('ana', { 'usuarios/ana': ficha() })); for (const r of ['cuenta/ana/eventos/e1', 'cuenta/ana/salidas/s1', 'cuenta/ana/perfil']) await no(pon('ana', { [r]: reg() })); await no(pon('ana', { [`cuentaArchivos/ana/${H}`]: 'UEs=' }));
    await si(pon('ana', { 'usuarios/ana/datos': AH })); await si(pon('ana', { 'cuenta/ana/eventos/e1': reg(), 'cuenta/ana/salidas/s1': reg(), 'cuenta/ana/perfil': reg(), [`cuentaArchivos/ana/${H}`]: 'UEs=' })); await si(lee('ana', 'cuenta/ana'));
    for (const u of [undefined, 'eva']) { for (const r of ['cuenta/ana', 'cuenta', `cuentaArchivos/ana/${H}`, 'cuentaArchivos/ana']) await no(lee(u, r)); await no(pon(u, { 'cuenta/ana/perfil': reg() })); await no(pon(u, { 'cuenta/ana': null })); }
  });
  it('rechaza datos raros y deja borrarlo todo', async () => {
    await pon('ana', { 'usuarios/ana': ficha(1) }); for (const x of [{ d: 5 }, { t: 'x' }, { otro: 1 }, { t: Date.now() + 9e9 }, { d: 'x'.repeat(20001) }]) await no(pon('ana', { 'cuenta/ana/salidas/s1': reg(x) })); await no(pon('ana', { 'cuentaArchivos/ana/corto': 'a' }));
    await si(pon('ana', { 'cuenta/ana/salidas/s1': { t: 5, borrado: true } })); await si(pon('ana', { 'cuenta/ana': null, 'cuentaArchivos/ana': null, 'usuarios/ana/datos': null }));
  });
});
describe('salidas de Garmin', () => {
  it('solo las ve su dueño, que puede borrarlas pero no inventarlas', async () => {
    await env.withSecurityRulesDisabled((c) => update(ref(c.database() as any), { 'garmin/ana/salidas/1': { nombre: 'S', fit: true }, 'garminFit/ana/1': 'UEs=', 'servidor/garmin/uid': 'ana' }));
    await si(lee('ana', 'garmin/ana')); await si(lee('ana', 'garminFit/ana/1')); for (const u of [undefined, 'eva']) for (const r of ['garmin/ana', 'garminFit/ana/1', 'garminOmitidas/ana', 'garminFit']) await no(lee(u, r));
    for (const u of [undefined, 'eva', 'ana']) await no(lee(u, 'servidor/garmin')); await no(pon('ana', { 'servidor/garmin/uid': 'ana' })); await no(pon('ana', { 'garmin/ana/salidas/2': { nombre: 'X' } })); await no(pon('eva', { 'garminFit/ana': null }));
    await si(pon('ana', { 'garminOmitidas/ana/1': true })); await no(pon('ana', { 'garminOmitidas/ana/1': 'x' })); await no(pon('eva', { 'garminOmitidas/ana/2': true })); await si(pon('ana', { 'garmin/ana': null, 'garminFit/ana': null, 'garminOmitidas/ana': null }));
  });
});
describe('WHOOP', () => {
  it('solo lo ve su dueño; las claves, nadie', async () => {
    await env.withSecurityRulesDisabled((c) => update(ref(c.database() as any), { 'whoop/ana/dias/1/r': { p: 70 }, 'servidor/whoop/ana': { a: 'x', r: 'y' } }));
    await si(lee('ana', 'whoop/ana')); for (const u of [undefined, 'eva']) for (const r of ['whoop/ana', 'whoop']) await no(lee(u, r)); for (const u of [undefined, 'eva', 'ana']) { await no(lee(u, 'servidor/whoop/ana')); await no(pon(u, { 'servidor/whoop/ana': null })); }
    await no(pon('ana', { 'whoop/ana/dias/1/r': { p: 99 } })); await no(pon('eva', { 'whoop/ana': null })); await si(pon('ana', { 'whoop/ana': null }));
  });
  it('Healthspan: cada uno apunta lo suyo, con valores posibles', async () => {
    const r = 'healthspan/ana/2026-12-27', x = { edad: 44.2, ritmo: -0.3 }; await no(pon('ana', { [r]: x })); await si(pon('ana', { 'usuarios/ana': { nombre: 'Ana', condiciones: 1 } })); await si(pon('ana', { [r]: x })); await si(lee('ana', 'healthspan/ana'));
    for (const u of [undefined, 'eva']) { await no(lee(u, 'healthspan/ana')); await no(pon(u, { [r]: x })); } for (const y of [{ edad: 500, ritmo: 1 }, { edad: 44 }, { ...x, otro: 1 }]) await no(pon('ana', { [r]: y })); await no(pon('ana', { 'healthspan/ana/hoy': x })); await si(pon('ana', { [r]: null }));
  });
});
describe('borrar', () => {
  it('el ciclista borra todo el evento de una vez; un seguidor no', async () => { await crear(); await unir('eva'); await pon('eva', { [`chat/${E}/000000000001`]: msj('eva') }); await pon('ana', { [`directo/${E}`]: P }); const t = Object.fromEntries(['eventos', 'invitaciones', 'entradas', 'vetados', 'miembros', 'directo', 'chat', 'denuncias'].map((k) => [`${k}/${E}`, null])); await no(pon('eva', t)); await si(pon('ana', { ...t, [`misEventos/ana/${E}`]: null })); });
  it('cada uno solo toca su perfil', async () => { await si(pon('eva', { 'usuarios/eva': { nombre: 'Eva', condiciones: 1 } })); await no(pon('leo', { 'usuarios/eva': null })); await no(pon('eva', { 'usuarios/eva': { nombre: 'Eva', condiciones: 1, telefono: '600' } })); });
});
describe('índice y perfil', () => {
  it('la receta del índice solo se lee con cuenta y nadie la escribe', async () => { await env.withSecurityRulesDisabled(async (c) => { await update(ref(c.database() as any), { 'ajustes/indice': { sube: 1 } }); }); await no(lee(undefined, 'ajustes/indice')); await si(lee('ana', 'ajustes/indice')); await no(pon('ana', { 'ajustes/indice/sube': 2 })); });
  it('en el perfil caben los tests y la tensión', async () => { await si(pon('ana', { 'usuarios/ana': { nombre: 'Ana', condiciones: 1, datos: 1 } })); await si(pon('ana', { 'cuenta/ana/perfil': { t: 1, d: 'x'.repeat(50000) } })); await no(pon('ana', { 'cuenta/ana/perfil': { t: 1, d: 'x'.repeat(60001) } })); });
});
describe('suscripción', () => {
  const D = 864e5, u = { 'usuarios/ana': { nombre: 'Ana', condiciones: 1 } }, srv = (d: object) => env.withSecurityRulesDisabled(async (c) => { await update(ref(c.database() as any), d); }), S = 'suscripciones/ana', on = { 'ajustes/suscripcion': { activa: true, desde: Date.now() - 100 * D } };
  it('el alta se apunta una vez, con la hora del servidor, y nadie se regala días', async () => {
    await no(pon('ana', { [`${S}/alta`]: AH })); await si(pon('ana', u)); await no(pon('ana', { [`${S}/alta`]: Date.now() + 99 * D })); await no(pon('eva', { [`${S}/alta`]: AH })); await si(pon('ana', { [`${S}/alta`]: AH })); await no(pon('ana', { [`${S}/alta`]: AH }));
    for (const k of ['siempre', 'probar', 'hasta', 'renueva', 'extra', 'guardado']) await no(pon('ana', { [`${S}/${k}`]: ['hasta', 'extra', 'guardado'].includes(k) ? 9e15 : true })); await no(pon('ana', { [S]: null })); await no(pon('ana', { 'ajustes/suscripcion/activa': false })); await si(lee('ana', S)); await no(lee('eva', S)); await si(lee(undefined, 'ajustes/suscripcion')); await no(pon('ana', { 'servidor/compras/1': 'ana' }));
    await si(pon('ana', { 'usuarios/ana': null })); await si(pon('ana', { [S]: null }));
  });
  it('recomendaciones: cada uno ve las suyas y solo escribe el servidor', async () => { await srv({ ...u, 'amigos/ana': { codigo: 'ABCDEF' }, 'ajustes/amigos': true, 'servidor/padrinos/eva': { de: 'ana' } }); await si(lee('ana', 'amigos/ana')); await no(lee('eva', 'amigos/ana')); await si(lee('ana', 'ajustes/amigos')); await no(lee('ana', 'servidor/padrinos')); await no(pon('ana', { 'amigos/ana/premios/x': { t: 1, nombre: 'X', dias: 30 } })); await no(pon('ana', { 'ajustes/amigos': false })); await no(pon('ana', { 'amigos/ana': null })); await si(pon('ana', { 'usuarios/ana': null })); await si(pon('ana', { 'amigos/ana': null })); });
  it('apagada, se comparte como siempre', async () => { await si(crear()); });
  it('encendida: gratis 30 días, pagada o siempre; si no, no se comparte', async () => {
    await srv(on); await no(crear());
    for (const [x, ok] of [[{ alta: Date.now() - 29 * D }, true], [{ alta: Date.now() - 31 * D }, false], [{ alta: 1, hasta: Date.now() + D }, true], [{ alta: 1, hasta: Date.now() - 2 * D }, false], [{ alta: 1, siempre: true }, true], [{ alta: 1, extra: Date.now() + D }, true], [{ alta: 1, extra: Date.now() - 1000 }, false], [{ alta: 1, hasta: Date.now() - 9 * D, guardado: 30 }, true], [{ alta: 1, hasta: Date.now() - 31 * D, guardado: 30 }, false]] as const) { await env.clearDatabase(); await srv({ ...on, [S]: x }); await (ok ? si(crear()) : no(crear())); }
    await env.clearDatabase(); await srv({ 'ajustes/suscripcion': { activa: true, desde: Date.now() }, [S]: { alta: 1 } }); await si(crear());
  });
  it('si caduca con un evento compartido, sigue funcionando y sus seguidores entran', async () => { await crear(); await srv({ ...on, [S]: { alta: 1 } }); await si(pon('ana', { [`directo/${E}`]: P })); await si(pon('ana', { [`eventos/${E}`]: evento({ nombre: 'Otro' }) })); await si(unir('eva')); await si(lee('eva', `directo/${E}`)); });
});
