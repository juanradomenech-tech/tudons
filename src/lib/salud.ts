import { alRefrescar } from './cambios';
import { useCallback, useEffect, useRef, useState } from 'react';
import { agruparNoches, elegirPulso, type CurvaPulso, type SeriePulso, type Muestra, type Noche, type SerieSalud } from '@tudons/core';
import { ES_APP } from './nativo';
/** Apple Salud solo se lee en la app, cada vez que se abre: Tudons no lo guarda ni lo envía. */
const K = 'tudons-salud', PRUEBA = import.meta.env.VITE_NUBE === 'local' && !!localStorage.getItem('tudons-salud-prueba');
export const HAY_SALUD = ES_APP || PRUEBA;
const pide = async () => { if (!PRUEBA) await (await import('@tudons/gps')).Salud.pedir(); };
const lee = async () => agruparNoches(PRUEBA ? (JSON.parse(localStorage.getItem('tudons-salud-prueba')!) as Muestra[]) : (await (await import('@tudons/gps')).Salud.sueno({ dias: 30 })).tramos);
export type Medidas = Record<string, SerieSalud[]>;
const mide = async (): Promise<Medidas> => (PRUEBA ? JSON.parse(localStorage.getItem('tudons-reloj-prueba') ?? '{}') : (await (await import('@tudons/gps')).Salud.medidas({ dias: 365 })).medidas);
/** Los anillos de hoy: valores, objetivos y el dibujo oficial en PNG. */
export interface Anillos { mov: number; movMeta: number; eje: number; ejeMeta: number; pie: number; pieMeta: number; dibujo?: string }
const anilla = async (): Promise<{ hoy?: Anillos }> => { if (PRUEBA) return JSON.parse(localStorage.getItem('tudons-anillos-prueba') ?? '{}'); try { const { Salud } = await import('@tudons/gps'); await Salud.pedir(); return await Salud.anillos({ lado: 150 }); } catch { return {}; } };
const puesta = () => { try { return localStorage.getItem(K) === '1'; } catch { return false; } }, pon = (x: boolean) => { try { if (x) localStorage.setItem(K, '1'); else localStorage.removeItem(K); } catch { /* sin almacén */ } dispatchEvent(new Event(K)); };
/** Lee al conectar y cada vez que se vuelve a la app. */
function useLectura<X>(f: () => Promise<X>, vacio: X) {
  const [si, setSi] = useState(() => HAY_SALUD && puesta()), [l, setL] = useState<X | null>(null), [mal, setMal] = useState(false), v = useRef(vacio);
  useEffect(() => { const g = () => { const x = HAY_SALUD && puesta(); setSi(x); if (!x) setL(null); }; addEventListener(K, g); return () => removeEventListener(K, g); }, []);
  const trae = useCallback(() => f().then((x) => { setL(x); setMal(false); }, () => { setL(v.current); setMal(true); }), [f]);
  useEffect(() => { if (!si) return; trae(); const f = () => { if (!document.hidden) trae(); }; document.addEventListener('visibilitychange', f); const deja = alRefrescar(trae); return () => { deja(); document.removeEventListener('visibilitychange', f); }; }, [si, trae]);
  return { si, l, mal, setMal };
}
export function useNoches() {
  const { si, l, mal, setMal } = useLectura<Noche[]>(lee, []);
  return { si, noches: l, mal, conectar: async () => { try { await pide(); pon(true); } catch { setMal(true); } }, quitar: () => pon(false) };
}
/** Medidas diarias del reloj o la pulsera, por aparato. */
export const useReloj = () => useLectura<Medidas>(mide, {}).l;
export interface PulsoNoche extends CurvaPulso { ini: number; fin: number; fuente: string }
const laten = async (w: [number, number] | null): Promise<PulsoNoche | null> => {
  const noche = (await lee().catch(() => []))[0], hoy = new Date().setHours(0, 0, 0, 0), [ini, fin] = noche && noche.fin >= hoy ? [noche.ini, noche.fin] : (w ?? [0, 0]); if (!(fin > ini)) return null;
  const series = PRUEBA ? (JSON.parse(localStorage.getItem('tudons-pulso-prueba') ?? '[]') as SeriePulso[]) : await (async () => { const { Salud } = await import('@tudons/gps'); await Salud.pedir(); return (await Salud.pulso({ ini, fin })).series; })().catch(() => []), s = elegirPulso(series, ini, fin); return s && { ...s.curva, ini, fin, fuente: s.fuente };
};
/** El pulso de la última noche, si acaba hoy. Las horas salen de Apple Salud o, si no tiene la noche, de WHOOP. Solo en la app. */
export function usePulsoNoche(ini?: number, fin?: number) { const f = useCallback(() => laten(ini && fin ? [ini, fin] : null), [ini, fin]); return useLectura<PulsoNoche | null>(f, null).l; }
/** Solo en la app y con Apple Watch. En una app sin actualizar no hay nada que leer y el bloque no sale. */
export const useAnillos = () => useLectura<{ hoy?: Anillos }>(anilla, {}).l;
