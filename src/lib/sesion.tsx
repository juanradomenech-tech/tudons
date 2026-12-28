import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { reenviar, type Yo } from './directo';
import { abrirNube, HAY_NUBE, type Nube } from './nube';
import { estadoDe, type Ajustes, type Datos, type Estado } from './suscripcion';

export interface Sesion { cargando: boolean; falla: boolean; n: Nube | null; uid: string | null; yo: Yo | null; plan: Estado }
type Base = Omit<Sesion, 'plan'>;
const VACIA: Base = { cargando: true, falla: false, n: null, uid: null, yo: null }, Ctx = createContext<Sesion>({ ...VACIA, plan: { tipo: 'apagada', puede: true } });
export const useSesion = () => useContext(Ctx);
/** Abre la sesión en las pantallas que la necesitan. */
export function ConSesion({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Base>(HAY_NUBE ? VACIA : { ...VACIA, cargando: false });
  useEffect(() => {
    if (!HAY_NUBE) return; let vivo = true, a = () => {}, b = () => {};
    abrirNube().then((n) => { if (!vivo) return; a = n.oirSesion((uid) => { b(); if (!uid) { setS({ ...VACIA, cargando: false, n }); return; }
      setS({ ...VACIA, n, uid }); b = n.oir<Yo>(`usuarios/${uid}`, (yo) => setS({ cargando: false, falla: false, n, uid, yo }), () => setS({ ...VACIA, cargando: false, falla: true, n })); reenviar(n, uid); }); }, () => vivo && setS({ ...VACIA, cargando: false, falla: true }));
    const red = () => setS((x) => { if (x.n && x.uid) reenviar(x.n, x.uid); return x; }); addEventListener('online', red);
    return () => { vivo = false; a(); b(); removeEventListener('online', red); };
  }, []);
  // Suscripción. Sin conexión o si algo falla, no se cierra nada: las reglas del servidor son las que mandan.
  const { n, uid } = s, alta = !!s.yo, [aj, setAj] = useState<Ajustes | null>(null), [sus, setSus] = useState<{ uid: string; d: Datos | null } | null>(null);
  useEffect(() => n?.oir<Ajustes>('ajustes/suscripcion', setAj, () => setAj(null)), [n]);
  useEffect(() => { if (n && uid && alta) return n.oir<Datos>(`suscripciones/${uid}`, (d) => { setSus({ uid, d }); if (!d?.alta) n.poner({ [`suscripciones/${uid}/alta`]: n.AHORA }).catch(() => {}); }, () => setSus(null)); setSus(null); }, [n, uid, alta]);
  const listo = !!n && !s.cargando && !s.falla && (!uid || sus?.uid === uid), plan: Estado = listo ? estadoDe(aj, sus?.d ?? null, !!uid && alta, Date.now() + n.desfase()) : { tipo: 'apagada', puede: true };
  return <Ctx.Provider value={{ ...s, plan }}>{children}</Ctx.Provider>;
}
