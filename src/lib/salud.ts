import { useCallback, useEffect, useState } from 'react';
import { agruparNoches, type Muestra, type Noche } from '@tudons/core';
import { ES_APP } from './nativo';
/** Apple Salud solo se lee en la app, cada vez que se abre: Tudons no lo guarda ni lo envía. */
const K = 'tudons-salud', PRUEBA = import.meta.env.VITE_NUBE === 'local' && !!localStorage.getItem('tudons-salud-prueba');
export const HAY_SALUD = ES_APP || PRUEBA;
const pide = async () => { if (!PRUEBA) await (await import('@tudons/gps')).Salud.pedir(); };
const lee = async () => agruparNoches(PRUEBA ? (JSON.parse(localStorage.getItem('tudons-salud-prueba')!) as Muestra[]) : (await (await import('@tudons/gps')).Salud.sueno({ dias: 30 })).tramos);
const puesta = () => { try { return localStorage.getItem(K) === '1'; } catch { return false; } }, pon = (x: boolean) => { try { if (x) localStorage.setItem(K, '1'); else localStorage.removeItem(K); } catch { /* sin almacén */ } };
export function useNoches() {
  const [si, setSi] = useState(() => HAY_SALUD && puesta()), [l, setL] = useState<Noche[] | null>(null), [mal, setMal] = useState(false);
  const trae = useCallback(() => lee().then((x) => { setL(x); setMal(false); }, () => { setL([]); setMal(true); }), []);
  useEffect(() => { if (!si) return; trae(); const f = () => { if (!document.hidden) trae(); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [si, trae]);
  return { si, noches: l, mal, conectar: async () => { try { await pide(); pon(true); setSi(true); } catch { setMal(true); } }, quitar: () => { pon(false); setSi(false); setL(null); } };
}
