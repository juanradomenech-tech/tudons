import { useEffect, useState } from 'react';
import { abrir, ES_APP } from './nativo';
import type { Nube } from './nube';
import type { Salida } from './salidas';
import { useSesion } from './sesion';

export interface EstadoWhoop { ultima: number; error?: 'permiso' | 'limite' | 'whoop' | 'otro'; completo?: boolean }
export interface DiaWhoop { c?: { ini?: number; fin?: number; esf?: number; kj?: number; med?: number; max?: number; pas?: number }; r?: { p?: number; rep?: number; vfc?: number; o2?: number; piel?: number }; s?: { ini?: number; fin?: number; dur?: number; lig?: number; prof?: number; rem?: number; des?: number; cama?: number; cic?: number; int?: number; nec?: number; deu?: number; resp?: number; rend?: number; cons?: number; ef?: number } }
export interface EntrenoWhoop { ini?: number; fin?: number; dep?: string; esf?: number; med?: number; max?: number; kj?: number; dist?: number; alt?: number; z?: number[] }
export interface DatosWhoop { estado?: EstadoWhoop; dias?: Record<string, DiaWhoop>; entrenos?: Record<string, EntrenoWhoop>; siestas?: Record<string, { ini?: number; dur?: number }>; cuerpo?: { alt?: number; peso?: number; max?: number } }
type Oye = (d: DatosWhoop | null) => void;
/** Un solo oyente para toda la app: el historial no se vuelve a bajar en cada pantalla. */
let comp: { uid: string; d: DatosWhoop | null | undefined; subs: Set<Oye>; baja: () => void } | null = null;
function oirWhoop(n: Nube, uid: string, f: Oye) {
  if (comp?.uid !== uid) { comp?.baja(); const c = { uid, d: undefined as DatosWhoop | null | undefined, subs: new Set<Oye>(), baja: () => {} }; comp = c; const da = (d: DatosWhoop | null) => { c.d = d; c.subs.forEach((g) => g(d)); }; c.baja = n.oir<DatosWhoop>(`whoop/${uid}`, da, () => { if (comp === c) comp = null; da(null); }); }
  const c = comp!; c.subs.add(f); if (c.d !== undefined) f(c.d); return () => { c.subs.delete(f); };
}

/** null: no hay conexión con WHOOP; undefined: aún no se sabe. */
export function useWhoop(activo = true) {
  const { n, uid } = useSesion(), [d, setD] = useState<DatosWhoop | null | undefined>();
  useEffect(() => { setD(undefined); if (!uid) { comp?.baja(); comp = null; } if (!activo || !n || !uid) return; return oirWhoop(n, uid, setD); }, [n, uid, activo]);
  return d;
}
/** El entreno de WHOOP que más coincide en el tiempo con la salida: al menos, la mitad del más corto. */
export function entrenoDe(w: DatosWhoop | null | undefined, s: Pick<Salida, 'inicio' | 'resumen'>): EntrenoWhoop | null {
  const a = s.inicio * 1000, b = a + s.resumen.total * 1000; let mejor: EntrenoWhoop | null = null, mas = 0;
  for (const e of Object.values(w?.entrenos ?? {})) { if (!e.ini || !e.fin) continue; const c = Math.min(b, e.fin) - Math.max(a, e.ini); if (c > mas && c >= 0.5 * Math.min(b - a, e.fin - e.ini)) { mas = c; mejor = e; } }
  return mejor;
}
/** El día de WHOOP empieza al dormirse, no a medianoche. */
export const diaDe = (w: DatosWhoop | null | undefined, s: Pick<Salida, 'inicio'>): DiaWhoop | null => { const x = Object.values(w?.dias ?? {}).find((d) => d.c?.ini && d.c.ini <= s.inicio * 1000 && s.inicio * 1000 < (d.c.fin ?? d.c.ini + 36 * 36e5)); return x && (x.r || x.s) ? x : null; };
export const diasOrdenados = (w: DatosWhoop) => Object.values(w.dias ?? {}).filter((d) => d.c?.ini).sort((a, b) => b.c!.ini! - a.c!.ini!);
export const mediaDe = (l: DiaWhoop[], f: (d: DiaWhoop) => number | undefined) => { const v = l.map(f).filter((x): x is number => typeof x === 'number'); return v.length >= 7 ? v.reduce((a, b) => a + b, 0) / v.length : null; };

/* Conexión. El código de vuelta solo se acepta si este navegador empezó la conexión: nadie puede colar su WHOOP en otra cuenta. */
/** En la app, WHOOP vuelve a la web y la web abre la app: los estados que empiezan por «i» son de la app. */
const ESTADO = 'tudons-whoop';
let vuelta: { codigo?: string; mal?: true } | null = null;
/** Al arrancar: recoge la respuesta de WHOOP y limpia la dirección. */
export function recogerVuelta() {
  const q = new URLSearchParams(location.search), estado = q.get('state'); if (!estado || !(q.has('code') || q.has('error'))) return;
  if (!ES_APP && estado.startsWith('i')) { location.replace(`tudons://whoop?${q}`); history.replaceState(null, '', `${location.pathname}#/conectores`); return; }
  let mio: string | null = null; try { mio = sessionStorage.getItem(ESTADO); sessionStorage.removeItem(ESTADO); } catch { /* sin almacén */ }
  vuelta = q.has('code') && mio === estado ? { codigo: q.get('code')! } : { mal: true };
  history.replaceState(null, '', `${location.pathname}#/conectores`);
}
export function vueltaApp(q: URLSearchParams) { const mio = sessionStorage.getItem(ESTADO); sessionStorage.removeItem(ESTADO); vuelta = q.get('code') && mio && mio === q.get('state') ? { codigo: q.get('code')! } : { mal: true }; if (location.hash === '#/conectores') location.hash = '#/perfil'; setTimeout(() => { location.hash = '#/conectores'; }, 50); }
export const hayVuelta = () => !!vuelta;
export const cogerVuelta = () => { const v = vuelta; vuelta = null; return v; };
export async function empezar(n: Nube) {
  const abc = 'abcdefghijklmnopqrstuvwxyz012345', azar = [...crypto.getRandomValues(new Uint8Array(8))].map((x) => abc[x & 31]).join(''), estado = ES_APP ? `i${azar.slice(1)}` : azar.replace(/^i/, '6');
  const { url, error } = await n.llamar<{ url?: string; error?: string }>('whoop', { accion: 'empezar', estado }); if (!url) throw new Error(error ?? 'otro'); sessionStorage.setItem(ESTADO, estado); await abrir(url);
}
export const terminar = (n: Nube, codigo: string) => n.llamar<{ error: string | null }>('whoop', { accion: 'terminar', codigo });
export const desconectar = (n: Nube) => n.llamar('whoop', { accion: 'desconectar' });
