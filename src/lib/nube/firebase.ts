import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, GoogleAuthProvider, linkWithCredential, linkWithPhoneNumber, linkWithPopup, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, getAuth, onAuthStateChanged, RecaptchaVerifier, signInWithPhoneNumber, signOut, type ConfirmationResult } from 'firebase/auth';
import { connectDatabaseEmulator, get, getDatabase, limitToLast, onValue, orderByKey, query, ref, serverTimestamp, update } from 'firebase/database';
import { getFunctions, httpsCallable } from 'firebase/functions';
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
const CODIGOS: Record<string, CodigoErrorNube> = { 'auth/invalid-verification-code': 'codigo', 'auth/missing-verification-code': 'codigo', 'auth/code-expired': 'caducado', 'auth/session-expired': 'caducado', 'auth/too-many-requests': 'intentos', 'auth/quota-exceeded': 'intentos', 'auth/invalid-phone-number': 'telefono', 'auth/operation-not-allowed': 'telefono', 'auth/network-request-failed': 'red', 'auth/captcha-check-failed': 'robot', 'auth/requires-recent-login': 'reciente', 'auth/invalid-credential': 'clave', 'auth/wrong-password': 'clave', 'auth/user-not-found': 'clave', 'auth/email-already-in-use': 'correoUsado', 'auth/account-exists-with-different-credential': 'correoUsado', 'auth/invalid-email': 'correoMal', 'auth/missing-email': 'correoMal', 'auth/weak-password': 'claveCorta', 'auth/password-does-not-meet-requirements': 'claveCorta', 'auth/popup-closed-by-user': 'cancelado', 'auth/cancelled-popup-request': 'cancelado', 'auth/user-cancelled': 'cancelado', 'auth/popup-blocked': 'ventana', 'auth/credential-already-in-use': 'yaUnido', 'auth/provider-already-linked': 'yaUnido' };
const traducir = (e: unknown) => { const c = String((e as { code?: string })?.code ?? e); return new ErrorNube(CODIGOS[c] ?? (/permission.denied/i.test(c + String((e as Error)?.message ?? '')) ? 'permiso' : 'otro')); };
const intenta = async <T>(f: () => Promise<T>) => { try { return await f(); } catch (e) { throw traducir(e); } };

const google = () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; };
/** Comprobación antirrobots de Google: sin ella no se envía ningún SMS. */
const conRobot = (ancla: HTMLElement, f: (r: RecaptchaVerifier) => Promise<ConfirmationResult>) => intenta(async () => {
  const hueco = document.createElement('div'); ancla.replaceChildren(hueco); const robot = new RecaptchaVerifier(auth, hueco, { size: 'invisible' });
  try { const r = await f(robot); return (codigo: string) => intenta(async () => { await r.confirm(codigo); }); } finally { robot.clear(); }
});

export const nube: Nube = {
  AHORA: serverTimestamp(), desfase: () => desfase,
  oirSesion: (cb) => onAuthStateChanged(auth, (u) => cb(u?.uid ?? null)),
  entrarGoogle: () => intenta(async () => { await signInWithPopup(auth, google()); }),
  crearCorreo: (c, k) => intenta(async () => { const r = await createUserWithEmailAndPassword(auth, c, k); await sendEmailVerification(r.user).catch(() => {}); }),
  entrarCorreo: (c, k) => intenta(async () => { await signInWithEmailAndPassword(auth, c, k); }),
  recuperarClave: (c) => intenta(() => sendPasswordResetEmail(auth, c)),
  accesos: () => { const p = auth.currentUser?.providerData ?? [], de = (id: string) => p.find((x) => x.providerId === id); return { google: de('google.com')?.email ?? undefined, correo: de('password')?.email ?? undefined, movil: de('phone')?.phoneNumber ?? undefined }; },
  unirGoogle: () => intenta(async () => { await linkWithPopup(auth.currentUser!, google()); }),
  unirCorreo: (c, k) => intenta(async () => { const r = await linkWithCredential(auth.currentUser!, EmailAuthProvider.credential(c, k)); await sendEmailVerification(r.user).catch(() => {}); }),
  unirMovil: (tel, ancla) => conRobot(ancla, (robot) => linkWithPhoneNumber(auth.currentUser!, tel, robot)),
  pedirCodigo: (tel, ancla) => conRobot(ancla, (robot) => signInWithPhoneNumber(auth, tel, robot)),
  salir: () => signOut(auth),
  borrarAcceso: () => intenta(async () => { if (auth.currentUser) await deleteUser(auth.currentUser); }),
  llamar: <T,>(nombre: string, datos: Record<string, unknown>) => intenta(async () => (await httpsCallable(getFunctions(app, 'europe-west1'), nombre, { timeout: 120_000 })(datos)).data as T),
  poner: (r) => intenta(() => update(ref(db), r)),
  leer: (ruta) => intenta(async () => (await get(ref(db, ruta))).val()),
  oir: (ruta, cb, falla, ultimos) => onValue(ultimos ? query(ref(db, ruta), orderByKey(), limitToLast(ultimos)) : ref(db, ruta), (s) => cb(s.val()), falla),
};
