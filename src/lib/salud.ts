import { useCallback, useEffect, useRef, useState } from 'react';
import { agruparNoches, type Muestra, type Noche, type SerieSalud } from '@tudons/core';
import { ES_APP } from './nativo';
/** Apple Salud solo se lee en la app, cada vez que se abre: Tudons no lo guarda ni lo envía. */
const K = 'tudons-salud', PRUEBA = import.meta.env.VITE_NUBE === 'local' && !!localStorage.getItem('tudons-salud-prueba');
export const HAY_SALUD = ES_APP || PRUEBA;
const pide = async () => { if (!PRUEBA) await (await import('@tudons/gps')).Salud.pedir(); };
const lee = async () => agruparNoches(PRUEBA ? (JSON.parse(localStorage.getItem('tudons-salud-prueba')!) as Muestra[]) : (await (await import('@tudons/gps')).Salud.sueno({ dias: 30 })).tramos);
export type Medidas = Record<string, SerieSalud[]>;
const mide = async (): Promise<Medidas> => (PRUEBA ? JSON.parse(localStorage.getItem('tudons-reloj-prueba') ?? '{}') : (await (await import('@tudons/gps')).Salud.medidas({ dias: 365 })).medidas);
const puesta = () => { try { return localStorage.getItem(K) === '1'; } catch { return false; } }, pon = (x: boolean) => { try { if (x) localStorage.setItem(K, '1'); else localStorage.removeItem(K); } catch { /* sin almacén */ } dispatchEvent(new Event(K)); };
/** Lee al conectar y cada vez que se vuelve a la app. */
function useLectura<X>(f: () => Promise<X>, vacio: X) {
  const [si, setSi] = useState(() => HAY_SALUD && puesta()), [l, setL] = useState<X | null>(null), [mal, setMal] = useState(false), v = useRef(vacio);
  useEffect(() => { const g = () => { const x = HAY_SALUD && puesta(); setSi(x); if (!x) setL(null); }; addEventListener(K, g); return () => removeEventListener(K, g); }, []);
  const trae = useCallback(() => f().then((x) => { setL(x); setMal(false); }, () => { setL(v.current); setMal(true); }), [f]);
  useEffect(() => { if (!si) return; trae(); const f = () => { if (!document.hidden) trae(); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [si, trae]);
  return { si, l, mal, setMal };
}
export function useNoches() {
  const { si, l, mal, setMal } = useLectura<Noche[]>(lee, []);
  return { si, noches: l, mal, conectar: async () => { try { await pide(); pon(true); } catch { setMal(true); } }, quitar: () => pon(false) };
}
/** Medidas diarias del reloj o la pulsera, por aparato. */
export const useReloj = () => useLectura<Medidas>(mide, {}).l;
