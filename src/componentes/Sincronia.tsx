import { useEffect } from 'react';
import { alCambiar, alRefrescar } from '../lib/cambios';
import { sincronizar } from '../lib/cuenta';
import { ponEstado } from '../lib/estadoCuenta';
import { useSesion } from '../lib/sesion';
/** Mantiene este dispositivo y la cuenta iguales mientras la app está abierta. No pinta nada. */
export function Sincronia() {
  const { n, uid, yo } = useSesion(), activa = !!(n && uid && yo?.datos);
  useEffect(() => {
    if (!activa) { ponEstado(null); return; }
    let vivo = true, h: ReturnType<typeof setTimeout>, pend = false;
    const corre = async () => { ponEstado({ paso: 'guardando' }); pend = false; try { await sincronizar(n!, uid!); if (vivo && !pend) ponEstado({ paso: 'listo', t: Date.now() }); } catch { if (vivo) ponEstado({ paso: 'mal' }); } };
    const pide = (ms: number) => { pend = true; clearTimeout(h); h = setTimeout(corre, ms); };
    pide(0); const a = alCambiar(() => pide(1200)), red = () => pide(300), ve = () => { if (document.visibilityState === 'visible') pide(500); };
    // Lo que se cambia en otro dispositivo llega sin recargar. El primer aviso es lo que ya hay.
    let primero = true; const oye = n!.oir(`cuenta/${uid}/eventos`, () => { if (primero) primero = false; else pide(600); }, () => {});
    const deja = alRefrescar(() => { clearTimeout(h); return corre(); });
    addEventListener('online', red); document.addEventListener('visibilitychange', ve);
    return () => { vivo = false; clearTimeout(h); a(); oye(); deja(); removeEventListener('online', red); document.removeEventListener('visibilitychange', ve); };
  }, [activa, n, uid]);
  return null;
}
