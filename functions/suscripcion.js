import { createHash, verify, X509Certificate } from 'node:crypto';

/** Suscripción con el pago de Apple. Nada se cree sin la firma de Apple; lo que se guarda es hasta cuándo está pagada. */
export const APP = 'com.juanradomenech.tudons', PRODUCTOS = ['tudons.mensual', 'tudons.anual'];
const RAIZ_URL = 'https://www.apple.com/certificateauthority/AppleRootCA-G3.cer';
// Marcas de Apple en los certificados del App Store (1.2.840.113635.100.6.11.1 y 1.2.840.113635.100.6.2.1), tal como van en DER.
const OID_HOJA = Buffer.from('060a2a864886f76364060b01', 'hex'), OID_INTER = Buffer.from('060a2a864886f76364060201', 'hex');
export class ErrorCompra extends Error { constructor(codigo) { super(codigo); this.codigo = codigo; } }
const mal = (c) => { throw new ErrorCompra(c); };
const json = (x) => JSON.parse(Buffer.from(x, 'base64url').toString('utf8'));

let raizEnMemoria = null;
export async function raizApple(pedir = fetch) {
  if (!raizEnMemoria) { const r = await pedir(RAIZ_URL); if (!r.ok) mal('raiz'); raizEnMemoria = Buffer.from(await r.arrayBuffer()); }
  return raizEnMemoria;
}
/** Comprueba que Apple ha firmado una compra o un aviso y devuelve su contenido. */
export function comprobar(jws, raiz, ahora = Date.now()) {
  const partes = typeof jws === 'string' && jws.length < 60_000 ? jws.split('.') : []; if (partes.length !== 3) mal('formato');
  let cab; try { cab = json(partes[0]); } catch { mal('formato'); }
  if (cab.alg !== 'ES256' || !Array.isArray(cab.x5c) || cab.x5c.length !== 3) mal('formato');
  const der = cab.x5c.map((c) => Buffer.from(String(c), 'base64')); if (!der[2].equals(raiz)) mal('raiz');
  let c; try { c = der.map((d) => new X509Certificate(d)); } catch { mal('certificado'); }
  const [hoja, inter, rz] = c, vigente = (x) => Date.parse(x.validFrom) <= ahora && ahora <= Date.parse(x.validTo);
  if (!inter.verify(rz.publicKey) || !hoja.verify(inter.publicKey) || !vigente(hoja) || !vigente(inter) || !der[0].includes(OID_HOJA) || !der[1].includes(OID_INTER)) mal('certificado');
  if (!verify('sha256', Buffer.from(`${partes[0]}.${partes[1]}`), { key: hoja.publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(partes[2], 'base64url'))) mal('firma');
  return json(partes[1]);
}
/** Identificador que lleva la compra para saber de quién es, sin decirle a Apple el de la cuenta. Igual en la app. */
export function marcaDe(uid) { const h = createHash('sha256').update(`tudons:${uid}`).digest('hex'); return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`; }

const CLAVE = /^[0-9]{1,30}$/;
/** Guarda una compra ya comprobada. `cambia` hace una operación indivisible sobre una ruta. */
async function aplicar({ cambia }, uid, tr, ren) {
  if (tr.bundleId !== APP) mal('otra-app'); if (!PRODUCTOS.includes(tr.productId)) mal('producto');
  const firmada = Math.max(Number(tr.signedDate) || 0, Number(ren?.signedDate) || 0), devuelta = !!tr.revocationDate, gracia = Number(ren?.gracePeriodExpiresDate) || 0;
  const hasta = devuelta ? Number(tr.revocationDate) : Math.max(Number(tr.expiresDate) || 0, gracia); if (!hasta) mal('formato');
  return cambia(`suscripciones/${uid}`, (v) => {
    // Los avisos de Apple pueden llegar desordenados: uno antiguo no pisa a uno nuevo.
    if (v?.firmada > firmada) return v;
    const { extra, ...resto } = v ?? {}; let g = resto.guardado ?? 0; delete resto.guardado;
    // Meses ganados por recomendar: al volver a pagar se descuenta lo ya disfrutado, y lo que quedaba gratis se guarda.
    if (hasta > firmada) { const compra = Number(tr.purchaseDate) || firmada; if (g && v.hasta && compra > v.hasta + 864e5) g = Math.max(0, g - Math.ceil((compra - v.hasta) / 864e5)); if (extra > firmada) g += Math.floor((extra - firmada) / 864e5); }
    return { ...resto, ...(extra && hasta <= firmada ? { extra } : {}), ...(g ? { guardado: g } : {}), hasta, producto: tr.productId, renueva: devuelta ? false : ren ? ren.autoRenewStatus === 1 : v?.original === tr.originalTransactionId ? v.renueva ?? true : true, entorno: tr.environment === 'Production' ? 'real' : 'prueba', original: tr.originalTransactionId, firmada };
  });
}
/** Compra o restauración desde la app. */
export async function activar(o, uid, jws) {
  const tr = comprobar(jws, await o.raiz()), id = String(tr.originalTransactionId ?? ''); if (!CLAVE.test(id)) mal('formato');
  if (tr.appAccountToken && tr.appAccountToken.toLowerCase() !== marcaDe(uid)) mal('otra-cuenta');
  // Una suscripción de Apple vale para una sola cuenta de Tudons. Si la anterior ya no existe, pasa a esta.
  const de = await o.leer(`servidor/compras/${id}`); if (de && de !== uid && (await o.leer(`usuarios/${de}/nombre`))) mal('otra-cuenta');
  const r = await aplicar(o, uid, tr, null); await o.poner({ [`servidor/compras/${id}`]: uid }); return { hasta: r.hasta };
}
/** Avisos del servidor de Apple: renovaciones, bajas y devoluciones. */
export async function avisoApple(o, cuerpo) {
  const raiz = await o.raiz(), n = comprobar(cuerpo?.signedPayload, raiz), d = n.data; if (!d?.signedTransactionInfo) return { tipo: n.notificationType, hecho: false };
  const tr = comprobar(d.signedTransactionInfo, raiz), ren = d.signedRenewalInfo ? comprobar(d.signedRenewalInfo, raiz) : null, id = String(tr.originalTransactionId ?? ''); if (!CLAVE.test(id)) mal('formato');
  const uid = await o.leer(`servidor/compras/${id}`);
  // Sin dueño conocido (la app aún no la ha activado o la cuenta se borró) no hay nada que guardar.
  if (!uid) return { tipo: n.notificationType, hecho: false };
  if (!(await o.leer(`usuarios/${uid}/nombre`))) { await o.poner({ [`servidor/compras/${id}`]: null }); return { tipo: n.notificationType, hecho: false }; }
  await aplicar(o, uid, tr, ren); return { tipo: n.notificationType, hecho: true };
}
