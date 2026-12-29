import { useSyncExternalStore } from 'react';
import { ES_APP } from './nativo';
/** Noche es el de la marca y el de siempre. Se guarda en cada aparato: en el móvil, al sol, puede convenir otro. `index.html` lo pone antes de pintar, con la misma clave. */
export const TEMAS = ['noche', 'dia', 'auto'] as const;
export type Tema = (typeof TEMAS)[number];
const CLAVE = 'tudons-tema', claro = () => matchMedia('(prefers-color-scheme: light)'), oyen = new Set<() => void>();
export const temaElegido = (): Tema => { try { const x = localStorage.getItem(CLAVE) as Tema | null; return x && TEMAS.includes(x) ? x : 'noche'; } catch { return 'noche'; } };
let elegido = temaElegido();
export const esDia = () => elegido === 'dia' || (elegido === 'auto' && claro().matches);
function aplica() {
  const d = esDia(), h = document.documentElement; if (d) h.dataset.tema = 'dia'; else delete h.dataset.tema;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', d ? '#ffffff' : '#000000');
  // «only»: Safari 27.3 oscurece por su cuenta las páginas claras con el iPhone en oscuro (Adaptive Dark Mode) y le daba la vuelta a la bola.
  document.querySelector('meta[name=color-scheme]')?.setAttribute('content', d ? 'light only' : 'dark only');
  // La hora y la batería del iPhone, en negro sobre blanco.
  if (ES_APP) import('@capacitor/status-bar').then(({ StatusBar, Style }) => StatusBar.setStyle({ style: d ? Style.Light : Style.Dark })).catch(() => {});
  oyen.forEach((f) => f());
}
export function ponTema(x: Tema) { elegido = x; try { localStorage.setItem(CLAVE, x); } catch { /* solo dura esta visita */ } aplica(); }
export function arrancarTema() { aplica(); claro().addEventListener('change', () => { if (elegido === 'auto') aplica(); }); }
const oye = (f: () => void) => { oyen.add(f); return () => { oyen.delete(f); }; };
/** Para lo que no se pinta con los estilos, como el mapa. */
export const useDia = () => useSyncExternalStore(oye, esDia);
export const useTema = () => useSyncExternalStore(oye, () => elegido);
