import type { Nube } from './tipos';
export * from './tipos';
const env = import.meta.env, LOCAL = env.VITE_NUBE === 'local';
/** Sin clave del proyecto, el directo no aparece y el resto de la app funciona igual. */
export const HAY_NUBE = LOCAL || !!env.VITE_EMULADOR || !!env.VITE_FIREBASE_API_KEY;
let p: Promise<Nube> | null = null;
/** Firebase solo se descarga cuando hace falta. */
export const abrirNube = () => (p ??= (LOCAL ? import('./local') : import('./firebase')).then((m) => m.nube).catch((e) => { p = null; throw e; }));
