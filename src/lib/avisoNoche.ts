import { useEffect, useState } from 'react';
import { t } from '../i18n/es';
import { ES_APP } from './nativo';
/**
 * El aviso de cada noche lo lanza el propio iPhone: sin servidor y sin que salga ningún dato. Por eso no lleva cifras,
 * que además se verían con la pantalla bloqueada: dice que el resumen está listo y, al tocarlo, lo abre.
 */
const K = 'tudons-aviso-noche', ID = 2100, PRUEBA = import.meta.env.VITE_NUBE === 'local' && !!localStorage.getItem('tudons-aviso-prueba');
export const HAY_AVISO = ES_APP || PRUEBA;
/** Minutos desde medianoche, null si no lo quiere, undefined si aún no ha dicho nada. */
export const aviso = (): number | null | undefined => { try { const x = localStorage.getItem(K); return x === null ? undefined : x === 'no' ? null : Number(x); } catch { return null; } };
const oyen = new Set<() => void>(), guarda = (m: number | null) => { localStorage.setItem(K, m === null ? 'no' : String(m)); oyen.forEach((f) => f()); };
/** false si el iPhone no da permiso. */
export async function ponAviso(m: number | null): Promise<boolean> {
  if (PRUEBA) { if (m !== null && localStorage.getItem('tudons-aviso-prueba') === 'no') return false; guarda(m); return true; }
  const { LocalNotifications: L } = await import('@capacitor/local-notifications'); await L.cancel({ notifications: [{ id: ID }] }).catch(() => {}); if (m === null) { guarda(null); return true; }
  if ((await L.requestPermissions()).display !== 'granted') return false;
  await L.schedule({ notifications: [{ id: ID, title: t.avisoNoche.titulo, body: t.avisoNoche.cuerpo, sound: 'default', schedule: { on: { hour: Math.floor(m / 60), minute: m % 60 } }, extra: { ir: 'resumen' } }] }); guarda(m); return true;
}
export function useAviso() { const [x, setX] = useState(aviso); useEffect(() => { const f = () => setX(aviso()); oyen.add(f); return () => { oyen.delete(f); }; }, []); return x; }
/** Al tocar el aviso, también con la app cerrada, se abre la charla con el resumen. */
export async function oirAviso() { if (!ES_APP) return; try { const { LocalNotifications: L } = await import('@capacitor/local-notifications'); await L.addListener('localNotificationActionPerformed', (e) => { if (e.notification.extra?.ir === 'resumen') location.hash = `#/?resumen=${Date.now()}`; }); } catch { /* se abre la portada */ } }
