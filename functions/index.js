import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase } from 'firebase-admin/database';
import { defineSecret } from 'firebase-functions/params';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { codigo, ErrorAmigo, mirar, premio, usar } from './amigos.js';
import { traer } from './garmin.js';
import { activar, avisoApple, ErrorCompra, raizApple } from './suscripcion.js';
import { desconectar, direccion, sinPlaza, terminar, traerWhoop } from './whoop.js';

initializeApp();
/** Clave personal de Garmin Connect. Solo sirve para la cuenta de su dueño; dura como máximo un año. */
const CLAVE = defineSecret('GARMIN_PERSONAL_API_KEY');

// A minuto fijo: con «cada 60 minutos», cada despliegue volvía a contar desde cero.
export const traerGarmin = onSchedule(
  { schedule: '17 * * * *', timeZone: 'Europe/Madrid', region: 'europe-west1', secrets: [CLAVE], timeoutSeconds: 540, memory: '256MiB', maxInstances: 1, retryCount: 0 },
  async () => {
    const db = getDatabase(), uid = (await db.ref('servidor/garmin/uid').get()).val();
    if (typeof uid !== 'string' || !uid) { console.warn('Falta servidor/garmin/uid'); return; }
    const r = await traer({ clave: CLAVE.value().trim(), uid, leer: async (p) => (await db.ref(p).get()).val(), poner: (c) => db.ref().update(c), pedir: fetch });
    console.log(JSON.stringify(r)); // solo recuentos, nunca datos de las salidas
  },
);

/** Credenciales de la app de Tudons en WHOOP. */
const W_ID = defineSecret('WHOOP_CLIENT_ID'), W_SECRETO = defineSecret('WHOOP_CLIENT_SECRET');
const conWhoop = (uid) => { const db = getDatabase(); return { uid, id: W_ID.value().trim(), secreto: W_SECRETO.value().trim(), leer: async (p) => (await db.ref(p).get()).val(), poner: (c) => db.ref().update(c), pedir: fetch }; };

/** Conectar y desconectar. Cada persona solo puede hacerlo con su cuenta. */
export const whoop = onCall(
  { region: 'europe-west1', secrets: [W_ID, W_SECRETO], cors: ['https://tudons.juanradomenech.com', 'capacitor://localhost'], timeoutSeconds: 120, memory: '256MiB', maxInstances: 5 },
  async (p) => {
    const uid = p.auth?.uid, d = p.data ?? {}; if (!uid) throw new HttpsError('unauthenticated', 'sesion');
    const o = conWhoop(uid);
    if (d.accion === 'empezar') { if (!/^[a-z0-9]{8}$/.test(d.estado)) throw new HttpsError('invalid-argument', 'estado'); if (await sinPlaza(o)) { console.log('whoop: sin plazas'); return { error: 'lleno' }; } return { url: direccion(o.id, d.estado) }; }
    if (d.accion === 'terminar') {
      if (typeof d.codigo !== 'string' || !d.codigo || d.codigo.length > 2000) throw new HttpsError('invalid-argument', 'codigo');
      if (!(await o.leer(`usuarios/${uid}`))) throw new HttpsError('failed-precondition', 'cuenta');
      try { const r = await terminar(o, d.codigo); console.log(JSON.stringify(r)); return { error: r.error }; } catch (e) { throw new HttpsError('failed-precondition', e.codigo ?? 'otro'); }
    }
    if (d.accion === 'desconectar') { await desconectar(o); return {}; }
    throw new HttpsError('invalid-argument', 'accion');
  },
);
export const sincronizarWhoop = onSchedule(
  { schedule: '47 * * * *', timeZone: 'Europe/Madrid', region: 'europe-west1', secrets: [W_ID, W_SECRETO], timeoutSeconds: 540, memory: '256MiB', maxInstances: 1, retryCount: 0 },
  async () => {
    const db = getDatabase(), t0 = Date.now();
    for (const uid of Object.keys((await db.ref('servidor/whoop').get()).val() ?? {})) {
      if (Date.now() - t0 > 420_000) break;
      const o = conWhoop(uid);
      if (!(await o.leer(`usuarios/${uid}`))) { await desconectar(o); continue; } // la cuenta ya no existe
      if ((await o.leer(`whoop/${uid}/estado/error`)) === 'permiso') continue; // hasta que lo vuelva a conectar
      console.log(JSON.stringify(await traerWhoop(o)));
    }
  },
);

const conCompras = () => { const db = getDatabase(); return { raiz: () => raizApple(), leer: async (p) => (await db.ref(p).get()).val(), poner: (c) => db.ref().update(c), cambia: async (p, f) => (await db.ref(p).transaction(f)).snapshot.val() }; };
/** Activa en la cuenta la suscripción que se acaba de comprar o restaurar. */
export const suscripcion = onCall(
  { region: 'europe-west1', cors: ['https://tudons.juanradomenech.com', 'capacitor://localhost'], timeoutSeconds: 60, memory: '256MiB', maxInstances: 5 },
  async (p) => {
    const uid = p.auth?.uid; if (!uid) throw new HttpsError('unauthenticated', 'sesion');
    const o = conCompras(); if (!(await o.leer(`usuarios/${uid}/nombre`))) throw new HttpsError('failed-precondition', 'cuenta');
    try { return await activar(o, uid, p.data?.jws); } catch (e) { console.warn('compra', e instanceof ErrorCompra ? e.codigo : 'otro'); return { error: e instanceof ErrorCompra ? e.codigo : 'otro' }; } // el motivo va en la respuesta: el móvil lo explica
  },
);
/** Dirección que se pone en App Store Connect para los avisos de Apple (versión 2). Todo llega firmado. */
export const avisosApple = onRequest({ region: 'europe-west1', timeoutSeconds: 60, memory: '256MiB', maxInstances: 5 }, async (req, res) => {
  if (req.method !== 'POST') { res.status(405).end(); return; }
  try { console.log(JSON.stringify(await avisoApple(conCompras(), req.body))); res.status(200).end(); }
  catch (e) { console.warn('aviso', e instanceof ErrorCompra ? e.codigo : 'otro'); res.status(e instanceof ErrorCompra ? 400 : 500).end(); }
});

/** Recomendar Tudons. Apagado mientras `ajustes/amigos` no sea true. */
export const amigo = onCall(
  { region: 'europe-west1', cors: ['https://tudons.juanradomenech.com', 'capacitor://localhost'], timeoutSeconds: 60, memory: '256MiB', maxInstances: 5 },
  async (p) => {
    const uid = p.auth?.uid, d = p.data ?? {}; if (!uid) throw new HttpsError('unauthenticated', 'sesion');
    const o = conCompras(); if ((await o.leer('ajustes/amigos')) !== true) return { error: 'apagado' };
    try {
      if (d.accion === 'mirar') return await mirar(o, d.codigo);
      if (!(await o.leer(`usuarios/${uid}/nombre`))) return { error: 'espera' };
      if (d.accion === 'codigo') return await codigo(o, uid);
      if (d.accion === 'usar') return await usar(o, uid, d.codigo);
      if (d.accion === 'premio') { const u = await getAuth().getUser(uid); return await premio(o, uid, d.salida, u.emailVerified || !!u.phoneNumber || u.providerData.some((x) => x.providerId === 'google.com' || x.providerId === 'apple.com')); }
    } catch (e) { console.warn('amigo', e instanceof ErrorAmigo ? e.codigo : 'otro'); return { error: e instanceof ErrorAmigo ? e.codigo : 'otro' }; }
    throw new HttpsError('invalid-argument', 'accion');
  },
);
