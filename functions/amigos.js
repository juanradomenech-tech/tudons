import { randomInt } from 'node:crypto';

/** Recomendar Tudons: quien invita gana 30 días cuando su amigo, con la cuenta confirmada, importa su primera salida. El amigo tiene los 30 días de todo el mundo. */
export const DIA = 864e5, DIAS = 30, MAX_ANIO = 6, NUEVO = 14 * DIA;
// Sin 0, O, 1, I ni L, que se confunden al leerlos.
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', FORMA = /^[A-HJKMNP-Z2-9]{6}$/;
export class ErrorAmigo extends Error { constructor(codigo) { super(codigo); this.codigo = codigo; } }
const mal = (c) => { throw new ErrorAmigo(c); }, primero = (n) => String(n ?? '').trim().split(/\s+/)[0] ?? '';
const limpio = (c) => { const x = typeof c === 'string' ? c.toUpperCase().replace(/[\s-]/g, '') : ''; if (!FORMA.test(x)) mal('codigo'); return x; };

/** Hasta cuándo tiene la persona Tudons gratis, sin contar lo que paga. Igual en la app y en los permisos. */
export function finGratis(v, desde, ahora) { return Math.max(Math.max(v?.alta ?? ahora, desde ?? 0) + DIAS * DIA, v?.extra ?? 0, v?.guardado && v?.hasta ? v.hasta + v.guardado * DIA : 0); }
/** Suma un mes. Si ahora paga, se guarda y empieza a contar cuando deje de pagar. */
export function regala(v, desde, ahora) {
  const x = { ...(v ?? {}) }; if (x.hasta && x.hasta + DIA > ahora) return { ...x, guardado: (x.guardado ?? 0) + DIAS };
  const extra = Math.max(ahora, finGratis(x, desde, ahora)) + DIAS * DIA; delete x.guardado; return { ...x, extra };
}
/** El código de cada persona. Se crea la primera vez. */
export async function codigo(o, uid) {
  const ya = await o.leer(`amigos/${uid}/codigo`); if (ya) return { codigo: ya };
  for (let k = 0; k < 8; k++) {
    const c = Array.from({ length: 6 }, () => LETRAS[randomInt(LETRAS.length)]).join('');
    if ((await o.cambia(`servidor/codigos/${c}`, (v) => v ?? uid)) === uid) { await o.poner({ [`amigos/${uid}/codigo`]: c }); return { codigo: c }; }
  }
  mal('otro');
}
async function duenoDe(o, c) { const uid = await o.leer(`servidor/codigos/${limpio(c)}`), nombre = uid && (await o.leer(`usuarios/${uid}/nombre`)); if (!nombre) mal('codigo'); return { uid, nombre: primero(nombre) }; }
/** De quién es un código: solo el primer nombre. */
export const mirar = async (o, c) => ({ nombre: (await duenoDe(o, c)).nombre });
/** Apunta quién ha invitado a una cuenta recién creada. Una sola vez. */
export async function usar(o, uid, c, ahora = Date.now()) {
  const d = await duenoDe(o, c); if (d.uid === uid) mal('propio');
  const alta = await o.leer(`suscripciones/${uid}/alta`); if (!alta) mal('espera'); if (ahora - alta > NUEVO) mal('viejo');
  const p = await o.cambia(`servidor/padrinos/${uid}`, (v) => v ?? { de: d.uid, t: ahora }); if (p.de !== d.uid) mal('ya');
  await o.poner({ [`amigos/${uid}/invitado/por`]: d.nombre }); return { nombre: d.nombre };
}
/** El amigo ya usa Tudons: quien lo invitó gana su mes. `salida` es la huella del archivo, no la salida; cada archivo vale una sola vez. */
export async function premio(o, uid, salida, confirmada, ahora = Date.now()) {
  const p = await o.leer(`servidor/padrinos/${uid}`); if (!p) return {}; if (p.hecho) { await o.poner({ [`amigos/${uid}/invitado/hecho`]: true }); return { hecho: true }; }
  if (!confirmada) return { falta: 'confirmar' };
  if (typeof salida !== 'string' || !/^[\w-]{16,80}$/.test(salida)) mal('salida');
  if ((await o.cambia(`servidor/huellas/${salida}`, (v) => v ?? uid)) !== uid) return { falta: 'salida' };
  // Dos dispositivos a la vez: solo uno lo cobra.
  const marca = `${ahora}-${randomInt(1e9)}`, r = await o.cambia(`servidor/padrinos/${uid}`, (v) => (v && !v.hecho ? { ...v, hecho: marca } : v)); if (r?.hecho !== marca) return { hecho: true };
  const amigo = primero(await o.leer(`usuarios/${uid}/nombre`)), existe = await o.leer(`usuarios/${p.de}/nombre`), cambios = { [`amigos/${uid}/invitado/hecho`]: true };
  if (existe) {
    const antes = Object.values((await o.leer(`amigos/${p.de}/premios`)) ?? {}).filter((x) => x.dias > 0 && ahora - x.t < 365 * DIA).length, dias = antes < MAX_ANIO ? DIAS : 0;
    if (dias) { const desde = await o.leer('ajustes/suscripcion/desde'); await o.cambia(`suscripciones/${p.de}`, (v) => regala(v, desde, ahora)); }
    cambios[`amigos/${p.de}/premios/${marca}`] = { t: ahora, nombre: amigo, dias };
  }
  await o.poner(cambios); return { hecho: true };
}
