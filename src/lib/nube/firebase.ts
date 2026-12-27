import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, GoogleAuthProvider, linkWithCredential, linkWithPhoneNumber, linkWithPopup, sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, getAuth, indexedDBLocalPersistence, initializeAuth, OAuthProvider, onAuthStateChanged, PhoneAuthProvider, signInWithCredential, type AuthCredential, RecaptchaVerifier, signInWithPhoneNumber, signOut, type ConfirmationResult } from 'firebase/auth';
import { connectDatabaseEmulator, get, getDatabase, limitToLast, onValue, orderByKey, query, ref, serverTimestamp, update } from 'firebase/database';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { ES_APP } from '../nativo';
import { ErrorNube, type CodigoErrorNube, type Nube } from './tipos';

const env = import.meta.env, EMU = !!env.VITE_EMULADOR, PROYECTO = EMU ? 'demo-tudons' : 'project-d28af2be-1169-4fac-bf0';
const app = initializeApp({
  // Identifica el proyecto; no da permisos. Se pone al compilar para no guardarla en el repositorio.
  apiKey: EMU ? 'demo' : env.VITE_FIREBASE_API_KEY, authDomain: `${PROYECTO}.firebaseapp.com`, projectId: PROYECTO,
  appId: '1:797921164859:web:837da93d68166a0d3de61e', messagingSenderId: '797921164859',
  databaseURL: EMU ? 'http://127.0.0.1:9000?ns=demo-tudons-default-rtdb' : `https://${PROYECTO}-default-rtdb.europe-west1.firebasedatabase.app`,
});
// Dentro de la app no hay ventanas emergentes: sin este ajuste, el acceso se queda esperando para siempre.
const auth = ES_APP ? initializeAuth(app, { persistence: indexedDBLocalPersistence }) : getAuth(app), db = getDatabase(app);
auth.languageCode = 'es';
if (EMU) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectDatabaseEmulator(db, '127.0.0.1', 9000); auth.settings.appVerificationDisabledForTesting = true; }

let desfase = 0; onValue(ref(db, '.info/serverTimeOffset'), (s) => { desfase = s.val() ?? 0; });
const CODIGOS: Record<string, CodigoErrorNube> = { 'auth/invalid-verification-code': 'codigo', 'auth/missing-verification-code': 'codigo', 'auth/code-expired': 'caducado', 'auth/session-expired': 'caducado', 'auth/too-many-requests': 'intentos', 'auth/quota-exceeded': 'intentos', 'auth/invalid-phone-number': 'telefono', 'auth/operation-not-allowed': 'telefono', 'auth/network-request-failed': 'red', 'auth/captcha-check-failed': 'robot', 'auth/requires-recent-login': 'reciente', 'auth/invalid-credential': 'clave', 'auth/wrong-password': 'clave', 'auth/user-not-found': 'clave', 'auth/email-already-in-use': 'correoUsado', 'auth/account-exists-with-different-credential': 'correoUsado', 'auth/invalid-email': 'correoMal', 'auth/missing-email': 'correoMal', 'auth/weak-password': 'claveCorta', 'auth/password-does-not-meet-requirements': 'claveCorta', 'auth/popup-closed-by-user': 'cancelado', 'auth/cancelled-popup-request': 'cancelado', 'auth/user-cancelled': 'cancelado', 'auth/popup-blocked': 'ventana', 'auth/credential-already-in-use': 'yaUnido', 'auth/provider-already-linked': 'yaUnido' };
const traducir = (e: unknown) => { if (e instanceof ErrorNube) return e; const c = String((e as { code?: string })?.code ?? e); return new ErrorNube(CODIGOS[c] ?? (/permission.denied/i.test(c + String((e as Error)?.message ?? '')) ? 'permiso' : 'otro')); };
const intenta = async <T>(f: () => Promise<T>) => { try { return await f(); } catch (e) { throw traducir(e); } };

const google = () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; };
/** Comprobación antirrobots de Google: sin ella no se envía ningún SMS. */
const conRobot = (ancla: HTMLElement, f: (r: RecaptchaVerifier) => Promise<ConfirmationResult>) => intenta(async () => {
  const hueco = document.createElement('div'); ancla.replaceChildren(hueco); const robot = new RecaptchaVerifier(auth, hueco, { size: 'invisible' });
  try { const r = await f(robot); return (codigo: string) => intenta(async () => { await r.confirm(codigo); }); } finally { robot.clear(); }
});

/* Acceso en la app: el iPhone enseña su propia pantalla y devuelve una credencial, que se usa igual que en la web. */
const plugin = () => import('@capacitor-firebase/authentication').then((m) => m.FirebaseAuthentication);
const deIphone = (f: () => Promise<AuthCredential>) => intenta(async () => { try { return await f(); } catch (e) { if (/cancel|1001|-5\b/i.test(`${(e as { code?: string }).code ?? ''} ${(e as Error).message ?? ''}`)) throw { code: 'auth/user-cancelled' }; throw e; } });
const credGoogle = () => deIphone(async () => { const c = (await (await plugin()).signInWithGoogle({ skipNativeAuth: true })).credential; if (!c?.idToken) throw { code: 'auth/user-cancelled' }; return GoogleAuthProvider.credential(c.idToken, c.accessToken); });
const credApple = () => deIphone(async () => { const c = (await (await plugin()).signInWithApple({ skipNativeAuth: true })).credential; if (!c?.idToken) throw { code: 'auth/user-cancelled' }; return new OAuthProvider('apple.com').credential({ idToken: c.idToken, rawNonce: c.nonce }); });
/** El código llega por SMS; el iPhone demuestra a Google que la app es la auténtica, sin reCAPTCHA casi siempre. */
const movilApp = (tel: string, usa: (c: AuthCredential) => Promise<unknown>) => intenta(async () => {
  const P = await plugin(), id = await new Promise<string>((ok, mal) => { const l = [P.addListener('phoneCodeSent', (e) => { fin(); ok(e.verificationId); }), P.addListener('phoneVerificationFailed', (e) => { fin(); mal({ code: e.code ? `auth/${String(e.code).replace(/^auth\//, '')}` : 'auth/otro', message: e.message }); })], fin = () => l.forEach((x) => x.then((y) => y.remove())); P.signInWithPhoneNumber({ phoneNumber: tel, skipNativeAuth: true }).catch((e) => { fin(); mal(e); }); });
  return (codigo: string) => intenta(async () => { await usa(PhoneAuthProvider.credential(id, codigo)); });
});

export const nube: Nube = {
  AHORA: serverTimestamp(), desfase: () => desfase,
  oirSesion: (cb) => onAuthStateChanged(auth, (u) => cb(u?.uid ?? null)),
  entrarGoogle: () => intenta(async () => { if (ES_APP) await signInWithCredential(auth, await credGoogle()); else await signInWithPopup(auth, google()); }),
  entrarApple: () => intenta(async () => { await signInWithCredential(auth, await credApple()); }),
  crearCorreo: (c, k) => intenta(async () => { const r = await createUserWithEmailAndPassword(auth, c, k); await sendEmailVerification(r.user).catch(() => {}); }),
  entrarCorreo: (c, k) => intenta(async () => { await signInWithEmailAndPassword(auth, c, k); }),
  recuperarClave: (c) => intenta(() => sendPasswordResetEmail(auth, c)),
  accesos: () => { const p = auth.currentUser?.providerData ?? [], de = (id: string) => p.find((x) => x.providerId === id); return { google: de('google.com')?.email ?? undefined, apple: de('apple.com') ? de('apple.com')!.email ?? 'Apple' : undefined, correo: de('password')?.email ?? undefined, movil: de('phone')?.phoneNumber ?? undefined }; },
  unirGoogle: () => intenta(async () => { if (ES_APP) await linkWithCredential(auth.currentUser!, await credGoogle()); else await linkWithPopup(auth.currentUser!, google()); }),
  unirApple: () => intenta(async () => { await linkWithCredential(auth.currentUser!, await credApple()); }),
  unirCorreo: (c, k) => intenta(async () => { const r = await linkWithCredential(auth.currentUser!, EmailAuthProvider.credential(c, k)); await sendEmailVerification(r.user).catch(() => {}); }),
  unirMovil: (tel, ancla) => ES_APP ? movilApp(tel, (c) => linkWithCredential(auth.currentUser!, c)) : conRobot(ancla, (robot) => linkWithPhoneNumber(auth.currentUser!, tel, robot)),
  pedirCodigo: (tel, ancla) => ES_APP ? movilApp(tel, (c) => signInWithCredential(auth, c)) : conRobot(ancla, (robot) => signInWithPhoneNumber(auth, tel, robot)),
  salir: () => signOut(auth),
  borrarAcceso: () => intenta(async () => { if (auth.currentUser) await deleteUser(auth.currentUser); }),
  llamar: <T,>(nombre: string, datos: Record<string, unknown>) => intenta(async () => (await httpsCallable(getFunctions(app, 'europe-west1'), nombre, { timeout: 120_000 })(datos)).data as T),
  poner: (r) => intenta(() => update(ref(db), r)),
  leer: (ruta) => intenta(async () => (await get(ref(db, ruta))).val()),
  oir: (ruta, cb, falla, ultimos) => onValue(ultimos ? query(ref(db, ruta), orderByKey(), limitToLast(ultimos)) : ref(db, ruta), (s) => cb(s.val()), falla),
};
