import type { Paso } from '@tudons/core';
import { t } from '../i18n/es';
import { horaZona } from './formato';
const T = t.pasos;
/** «45 s», «2 min 10 s», «12 min», «1 h 05 min»: con más de diez minutos, los segundos sobran. */
export function duracionHabla(seg: number) { const s = Math.round(Math.abs(seg)); if (s < 60) return `${s} s`; if (s < 600) { const r = s % 60; return `${Math.floor(s / 60)} min${r ? ` ${r} s` : ''}`; } const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; }
/** «+2:10» por detrás, «−0:45» por delante. */
export const difCorta = (seg: number) => { const s = Math.round(Math.abs(seg)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0'); return `${s === 0 ? '' : seg > 0 ? '+' : '−'}${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${x}`; };
const JUSTO = 15;
export function textoPaso(p: Paso, zona: string) {
  const h = horaZona(p.t, zona), d = p.dif, tarde = (d ?? 0) > 0, justo = d !== null && Math.abs(d) < JUSTO, vas = d === null ? '' : justo ? T.justo : T.vas(duracionHabla(d), tarde), nombre = p.meta ? T.meta : p.nombre;
  const corte = p.corte === null ? '' : ` ${p.corte >= 0 ? T.sobra(duracionHabla(p.corte)) : T.cerrado(duracionHabla(p.corte))}`;
  // La diferencia va en el título: es lo que se lee de un vistazo en el reloj.
  return { titulo: vas ? `${nombre}: ${vas[0].toLowerCase()}${vas.slice(1)}` : nombre, texto: (p.objetivo === null ? T.sola(h) : T.horas(h, horaZona(p.objetivo, zona))) + corte,
    chat: T.chat(p.nombre, h) + (d === null ? '' : justo ? T.chatJusto : T.chatDif(duracionHabla(d), tarde)), fila: `${T.fila(h)}${d === null ? '' : `: ${vas[0].toLowerCase()}${vas.slice(1)}`}` };
}
