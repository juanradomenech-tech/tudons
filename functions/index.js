import { initializeApp } from 'firebase-admin/app';
import { getDatabase } from 'firebase-admin/database';
import { defineSecret } from 'firebase-functions/params';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { traer } from './garmin.js';

initializeApp();
/** Clave personal de Garmin Connect. Solo sirve para la cuenta de su dueño; dura como máximo un año. */
const CLAVE = defineSecret('GARMIN_PERSONAL_API_KEY');

export const traerGarmin = onSchedule(
  { schedule: 'every 60 minutes', timeZone: 'Europe/Madrid', region: 'europe-west1', secrets: [CLAVE], timeoutSeconds: 540, memory: '256MiB', maxInstances: 1, retryCount: 0 },
  async () => {
    const db = getDatabase(), uid = (await db.ref('servidor/garmin/uid').get()).val();
    if (typeof uid !== 'string' || !uid) { console.warn('Falta servidor/garmin/uid'); return; }
    const r = await traer({ clave: CLAVE.value().trim(), uid, leer: async (p) => (await db.ref(p).get()).val(), poner: (c) => db.ref().update(c), pedir: fetch });
    console.log(JSON.stringify(r)); // solo recuentos, nunca datos de las salidas
  },
);
