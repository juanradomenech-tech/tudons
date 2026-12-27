import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { reenviar, type Yo } from './directo';
import { abrirNube, HAY_NUBE, type Nube } from './nube';

export interface Sesion { cargando: boolean; falla: boolean; n: Nube | null; uid: string | null; yo: Yo | null }
const VACIA: Sesion = { cargando: true, falla: false, n: null, uid: null, yo: null }, Ctx = createContext<Sesion>(VACIA);
export const useSesion = () => useContext(Ctx);
/** Abre la sesión en las pantallas que la necesitan. */
export function ConSesion({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Sesion>(HAY_NUBE ? VACIA : { ...VACIA, cargando: false });
  useEffect(() => {
    if (!HAY_NUBE) return; let vivo = true, a = () => {}, b = () => {};
    abrirNube().then((n) => { if (!vivo) return; a = n.oirSesion((uid) => { b(); if (!uid) { setS({ ...VACIA, cargando: false, n }); return; }
      setS({ ...VACIA, n, uid }); b = n.oir<Yo>(`usuarios/${uid}`, (yo) => setS({ cargando: false, falla: false, n, uid, yo }), () => setS({ ...VACIA, cargando: false, falla: true, n })); reenviar(n, uid); }); }, () => vivo && setS({ ...VACIA, cargando: false, falla: true }));
    const red = () => setS((x) => { if (x.n && x.uid) reenviar(x.n, x.uid); return x; }); addEventListener('online', red);
    return () => { vivo = false; a(); b(); removeEventListener('online', red); };
  }, []);
  return <Ctx.Provider value={s}>{children}</Ctx.Provider>;
}
