import type { Evento } from './eventos';
import { llano } from './llano';
import type { Nota, Salida } from './salidas';
/**
 * Lo que la persona cuenta a Tudons sobre una salida o un evento. Se guarda en esa salida o ese evento, viaja con su cuenta y alimenta los cálculos:
 * el esfuerzo y las piernas, las molestias recientes y el viento con el que ella deja de salir. Solo lo ve su dueño: la ficha del directo no lo lleva.
 */
export type Etiqueta = 'viento' | 'lluvia' | 'frio' | 'calor' | 'averia' | 'molestia' | 'comida' | 'sueno';
export interface Senales { /** Esfuerzo, de 1 a 10. */ e?: number; p?: 'mal' | 'normal' | 'bien'; k?: Etiqueta[]; /** La molestia ya ha pasado. */ cura?: true; /** Viento previsto, en km/h, al aplazar un evento por él. */ v?: number }
export interface Comentario { /** Cuándo se dijo, en milisegundos. También lo identifica. */ t: number; x: string; s?: Senales; /** Borrado: se recuerda para que no vuelva desde otro aparato. */ b?: true }
export const vivos = (l: Comentario[] | undefined) => (l ?? []).filter((c) => !c.b).sort((a, b) => a.t - b.t);
/** Junta los de dos aparatos sin perder ninguno. Lo borrado gana. */
export function unir(a: Comentario[] | undefined, b: Comentario[] | undefined): Comentario[] | undefined { if (!a?.length && !b?.length) return a ?? b; const m = new Map<number, Comentario>(); for (const c of [...(a ?? []), ...(b ?? [])]) if (!m.get(c.t)?.b) m.set(c.t, c); return [...m.values()].sort((x, y) => x.t - y.t); }
const clave = (l: Comentario[] | undefined) => JSON.stringify([...(l ?? [])].sort((x, y) => x.t - y.t).map((c) => [c.t, !!c.b])); export const iguales = (a: Comentario[] | undefined, b: Comentario[] | undefined) => clave(a) === clave(b);
const NO = '(?:no (?:me )?|sin |nada de |ya no (?:me )?|tampoco )(?:\\w+ ){0,3}';
const CUERPO = '(rodillas?|espalda|lumbar\\w*|cuello|cervical\\w*|hombros?|munecas?|manos?|gemelos?|cuadriceps|isquio\\w*|gluteos?|tendon|aquiles|cadera|pies?|piernas?|ingle|culo|sillin)';
/** Lo que se entiende de un comentario. Lo que no se entiende se guarda igual, en sus palabras. */
export function leeComentario(frase: string): Senales {
  const q = llano(frase), hay = (x: string) => new RegExp(`\\b(?:${x})`).test(q), niega = (x: string) => new RegExp(`\\b${NO}(?:${x})`).test(q), es = (x: string) => hay(x) && !niega(x), s: Senales = {}, k: Etiqueta[] = [];
  const n = /\b(?:esfuerzo|un) (?:de |un )?(\d{1,2})(?: (?:de|sobre) (?:10|diez))?\b(?! ?(?:km|kilo|%|h\b|hora|min|w\b|vatio|lpm|de \w+))/.exec(q); if (n && Number(n[1]) >= 1 && Number(n[1]) <= 10 && /esfuerzo|(de|sobre) (10|diez)/.test(q)) s.e = Number(n[1]);
  else if (es('a tope|al limite|reventad|agotad|machacad|destrozad|dursim|durisim|muy dur|brutal')) s.e = 9; else if (es('dur[oa]|me ha costado|me costo|exigente|sufrid|sufri\\b|fuerte')) s.e = 7; else if (es('muy suave|paseo|paseito')) s.e = 2; else if (es('suave|facil|comod|tranquil|relajad')) s.e = 3;
  const P = '(?:las )?piernas (?:muy |super |un poco |algo |bastante )?'; if (es(`${P}(?:pesad|cargad|cansad|mal\\b|dur|flojas|vacias)|sin piernas|sin fuerza|pajara|petad|pete\\b`) || new RegExp('\\b(?:pesad|cargad|cansad)as (?:tenia |tengo )?(?:las )?piernas|(?:tenia|tengo|llevaba|con) (?:las )?(?:piernas )?(?:muy )?(?:pesad|cargad)as').test(q) && !niega('piernas|pesadas|cargadas')) s.p = 'mal'; else if (hay(`${P}(?:bien|fresc|ligeras|geniales?|perfect|buenas|como nuevas)|con fuerzas?|buenas piernas|muy buenas sensaciones|volaba`) && !niega('fuerzas?|piernas bien')) s.p = 'bien';
  if (new RegExp(`\\b(?:ya no (?:me )?(?:duelen?|molestan?)|(?:se me )?(?:ha|han) pasado|se me (?:fue|paso)|curad|recuperad[oa] de)`).test(q) && (hay(CUERPO) || hay('molestia|dolor'))) s.cura = true;
  else if ((es(`(?:dolor|dolia|duelen?|dolio|dolido|molest|sobrecarg|pinchazo en|tiron|calambre|rampa|contractur|rozadur|hormigue)`)) && (hay(CUERPO) || hay('calambre|rampa|tiron|contractur|rozadur|molestias?'))) k.push('molestia');
  if (es('viento|ventoler|vendaval|rachas')) k.push('viento'); if (es('lluvia|llovi|llueve|mojad|diluvi')) k.push('lluvia'); if (es('frio|helad|congelad')) k.push('frio'); if (es('(?:mucho |que )?calor|bochorno')) k.push('calor'); if (es('pinchad[oa]|pinche\\b|pinchazo(?! en)|averia|cadena|romp[ií]|roto|radio|cambio (?:falla|salta)')) k.push('averia'); if (es('pajara|hambre|sin comer|gel(?:es)?\\b|barritas?|sed\\b|sin agua|bebi|comi\\b')) k.push('comida'); if (es('dormi|sueno|sin dormir')) k.push('sueno');
  if (k.length) s.k = k; return s;
}
/** Añade un comentario a la nota de una salida. Rellena esfuerzo y piernas solo si la persona no los había puesto a mano. */
export function conComentario(n: Nota | undefined, c: Comentario): Nota { const puesto = n ?? {}; return { ...puesto, ...(c.s?.e && !(puesto.e && !puesto.a?.includes('e')) ? { e: c.s.e } : {}), ...(c.s?.p && !(puesto.p && !puesto.a?.includes('p')) ? { p: c.s.p } : {}), a: [...new Set([...(puesto.a ?? []), ...(c.s?.e && !puesto.e ? ['e' as const] : []), ...(c.s?.p && !puesto.p ? ['p' as const] : [])])], c: [...(puesto.c ?? []), c] }; }
/** Quita un comentario y lo que solo venía de él. */
export function sinComentario(n: Nota, t: number): Nota { const c = (n.c ?? []).map((x) => (x.t === t ? { t, x: '', b: true as const } : x)), q = vivos(c), r: Nota = { ...n, c }; for (const k of ['e', 'p'] as const) if (n.a?.includes(k)) { const u = [...q].reverse().find((x) => x.s?.[k]); if (u) Object.assign(r, { [k]: u.s![k] }); else { delete r[k]; r.a = r.a!.filter((x) => x !== k); } } return r; }

/** La última molestia de los 10 días anteriores, si no ha dicho que ya pasó. */
export function molestia(ss: Salida[], evs: Evento[], ahora: number): Comentario | null { const l = [...ss.flatMap((s) => vivos(s.nota?.c)), ...evs.flatMap((e) => vivos(e.comentarios))].filter((c) => c.t > ahora - 10 * 864e5 && c.t <= ahora && (c.s?.cura || c.s?.k?.includes('molestia'))).sort((a, b) => b.t - a.t)[0]; return l && !l.s?.cura ? l : null; }
/** Viento medio a partir del cual esta persona deja de salir, aprendido de los eventos que ha aplazado por él. Entre 25 y 40 km/h; sin datos, 40. */
export function limiteViento(evs: Evento[]): number { const l = evs.flatMap((e) => vivos(e.comentarios)).filter((c) => c.s?.v).sort((a, b) => b.t - a.t).slice(0, 5).map((c) => c.s!.v!).sort((a, b) => a - b); return l.length ? Math.round(Math.max(25, Math.min(40, l[l.length >> 1]))) : 40; }
