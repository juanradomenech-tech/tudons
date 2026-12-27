import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, deleteUser, getAuth, onAuthStateChanged, RecaptchaVerifier, signInWithPhoneNumber, signOut } from 'firebase/auth';
import { connectDatabaseEmulator, get, getDatabase, limitToLast, onValue, orderByKey, query, ref, serverTimestamp, update } from 'firebase/database';
import { ErrorNube, type CodigoErrorNube, type Nube } from './tipos';

const env = import.meta.env, EMU = !!env.VITE_EMULADOR, PROYECTO = EMU ? 'demo-tudons' : 'project-d28af2be-1169-4fac-bf0';
const app = initializeApp({
  // Identifica el proyecto; no da permisos. Se pone al compilar para no guardarla en el repositorio.
  apiKey: EMU ? 'demo' : env.VITE_FIREBASE_API_KEY, authDomain: `${PROYECTO}.firebaseapp.com`, projectId: PROYECTO,
  appId: '1:797921164859:web:837da93d68166a0d3de61e', messagingSenderId: '797921164859',
  databaseURL: EMU ? 'http://127.0.0.1:9000?ns=demo-tudons-default-rtdb' : `https://${PROYECTO}-default-rtdb.europe-west1.firebasedatabase.app`,
});
const auth = getAuth(app), db = getDatabase(app);
auth.languageCode = 'es';
if (EMU) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectDatabaseEmulator(db, '127.0.0.1', 9000); auth.settings.appVerificationDisabledForTesting = true; }

let desfase = 0; onValue(ref(db, '.info/serverTimeOffset'), (s) => { desfase = s.val() ?? 0; });
const CODIGOS: Record<string, CodigoErrorNube> = { 'auth/invalid-verification-code': 'codigo', 'auth/missing-verification-code': 'codigo', 'auth/code-expired': 'caducado', 'auth/session-expired': 'caducado', 'auth/too-many-requests': 'intentos', 'auth/quota-exceeded': 'intentos', 'auth/invalid-phone-number': 'telefono', 'auth/operation-not-allowed': 'telefono', 'auth/network-request-failed': 'red', 'auth/captcha-check-failed': 'robot', 'auth/requires-recent-login': 'reciente' };
const traducir = (e: unknown) => { const c = String((e as { code?: string })?.code ?? e); return new ErrorNube(CODIGOS[c] ?? (/permission.denied/i.test(c + String((e as Error)?.message ?? '')) ? 'permiso' : 'otro')); };
const intenta = async <T>(f: () => Promise<T>) => { try { return await f(); } catch (e) { throw traducir(e); } };

export const nube: Nube = {
  AHORA: serverTimestamp(), desfase: () => desfase,
  oirSesion: (cb) => onAuthStateChanged(auth, (u) => cb(u?.uid ?? null)),
  pedirCodigo: (tel, ancla) => intenta(async () => {
    // Comprobación antirrobots de Google: sin ella no se envía ningún SMS.
    const hueco = document.createElement('div'); ancla.replaceChildren(hueco);
    const robot = new RecaptchaVerifier(auth, hueco, { size: 'invisible' });
    try { const r = await signInWithPhoneNumber(auth, tel, robot); return (codigo: string) => intenta(async () => { await r.confirm(codigo); }); } finally { robot.clear(); }
  }),
  salir: () => signOut(auth),
  borrarAcceso: () => intenta(async () => { if (auth.currentUser) await deleteUser(auth.currentUser); }),
  poner: (r) => intenta(() => update(ref(db), r)),
  leer: (ruta) => intenta(async () => (await get(ref(db, ruta))).val()),
  oir: (ruta, cb, falla, ultimos) => onValue(ultimos ? query(ref(db, ruta), orderByKey(), limitToLast(ultimos)) : ref(db, ruta), (s) => cb(s.val()), falla),
};
