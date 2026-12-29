import type { Paso } from '@tudons/core';
import { t } from '../i18n/es';
import type { Toca } from './recuerda';
import { horasMin, horaZona } from './formato';
import { duracionVoz } from './voz';
const T = t.pasos;
/** «45 s», «2 min 10 s», «12 min», «1 h 05 min»: con más de diez minutos, los segundos sobran. */
export function duracionHabla(seg: number) { const s = Math.round(Math.abs(seg)); if (s < 60) return `${s} s`; if (s < 600) { const r = s % 60; return `${Math.floor(s / 60)} min${r ? ` ${r} s` : ''}`; } const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; }
/** «+2:10» por detrás, «−0:45» por delante. */
export const difCorta = (seg: number) => { const s = Math.round(Math.abs(seg)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0'); return `${s === 0 ? '' : seg > 0 ? '+' : '−'}${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${x}`; };
/** «➕2️⃣:4️⃣7️⃣» si se va más lento que el objetivo, «➖0️⃣:2️⃣8️⃣» si se va más rápido. La letra de un aviso no se puede agrandar; los emojis llenan más y llevan color. */
export const difEmoji = (seg: number) => { const c = difCorta(seg).replace('−', '-'); return (c[0] === '+' ? '➕' : c[0] === '-' ? '➖' : '') + c.replace(/^[+-]/, '').replace(/\d/g, (x) => `${x}\uFE0F\u20E3`); };
const JUSTO = 15;
export function textoPaso(p: Paso, zona: string) {
  const h = horaZona(p.t, zona), d = p.dif, tarde = (d ?? 0) > 0, justo = d !== null && Math.abs(d) < JUSTO, vas = d === null ? '' : justo ? T.justo : T.vas(duracionHabla(d), tarde), nombre = p.meta ? T.meta : p.nombre;
  // Manda el tiempo desde la salida, que es el que se ve en el ciclocomputador. Los pasos guardados antes no lo llevan.
  const cuando = p.llevas === undefined ? (p.objetivo === null ? T.sola(h) : T.horas(h, horaZona(p.objetivo, zona))) : d === null ? T.llevasSolo(horasMin(p.llevas), h) : T.llevas(horasMin(p.llevas), horasMin(Math.max(0, p.llevas - d)));
  const corte = p.corte === null ? '' : ` ${p.corte >= 0 ? T.sobra(duracionHabla(p.corte)) : T.cerrado(duracionHabla(p.corte))}`;
  // En el aviso del móvil, del reloj y del Garmin va solo la diferencia, y debajo el sitio: Juanra no los lee bien en ruta. Lo demás se dice en voz alta.
  const aviso = { titulo: d === null ? nombre : justo ? '✅' : difEmoji(d), texto: d === null ? `${cuando}${corte}` : `${nombre}.${corte}` };
  return { aviso, titulo: vas ? `${nombre}: ${vas[0].toLowerCase()}${vas.slice(1)}` : nombre, texto: cuando + corte,
    chat: T.chat(p.nombre, h) + (d === null ? '' : justo ? T.chatJusto : T.chatDif(duracionHabla(d), tarde)), fila: `${T.fila(h)}${d === null ? '' : `: ${vas[0].toLowerCase()}${vas.slice(1)}`}` };
}

/** Lo mismo, para oírlo: «Benasau. 3 minutos por delante.» Vibra una vez si va bien y dos si va por detrás. */
export function vozPaso(p: Paso): { texto: string; golpes: number } {
  const V = t.voz, d = p.dif, justo = d !== null && Math.abs(d) < JUSTO, partes = [`${p.meta ? V.meta : p.nombre}.`];
  if ((p.meta || d === null) && p.llevas !== undefined) partes.push(V.llevas(duracionVoz(p.llevas))); if (d !== null) partes.push(justo ? V.justo : V.dif(duracionVoz(d), d > 0));
  if (p.corte !== null && p.corte < 1800) partes.push(p.corte >= 0 ? V.corte(duracionVoz(p.corte)) : V.cerrado); return { texto: partes.join(' '), golpes: d !== null && !justo && d > 0 ? 2 : 1 };
}
const EMO = { platano: '🍌', barrita: '🍫', gel: '⚡️' } as const;
/** El aviso de beber, comer o rellenar: un icono grande y lo mínimo. */
export function textoToca(x: Toca): { titulo: string; texto: string; voz: string } {
  const V = t.voz, f = [x.rellena && V.rellena(x.rellena), x.bebe && x.come ? V.bebeCome(V.que[x.come]) : x.bebe ? V.bebe : x.come && V.come(V.que[x.come])].filter(Boolean) as string[];
  return { titulo: `${x.rellena ? '🚰' : ''}${x.bebe ? '💧' : ''}${x.come ? EMO[x.come] : ''}`, texto: f.join(' '), voz: f.join(' ') };
}
