import { t } from '../i18n/es';
import { curva, frescor } from './forma42';
import { malo, tiempoCasa, tiempoEvento, type Clima, type TiempoDia } from './clima';
import { leeComentario, vivos, type Comentario, type Senales } from './comentarios';
import type { Carga, Nivel } from './forma';
import type { Evento } from './eventos';
import { conSigno, diaLocal, ent, horaLocal, horaZona, horasMin, km1 } from './formato';
import type { Recomienda } from './hoy';
import { banda, PARTES, type IndiceDia, type Medido } from './indiceTudons';
import type { DiaPlan } from './pico';
import { diasDe, enCifras, entiende, llano, simula, type Idea, type Simula } from './planes';
import { exige } from './preparacion';
import type { Salida } from './salidas';
import { resumeDia } from './resumenDia';
import { diceTension } from './tension';
import type { DatosWhoop } from './whoop';
/** Qué se pregunta y la respuesta que calcula Tudons. En el iPhone, la IA de Apple la cuenta con sus palabras; en la web se enseña tal cual. */
const T = t.pregunta, DIA = 864e5, num = (d: string) => Math.round(Date.parse(`${d}T00:00Z`) / DIA), iso = (n: number) => new Date(n * DIA).toISOString().slice(0, 10), fe = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`));
export interface Datos { ss: Salida[]; cs: Carga[]; evs: Evento[]; hoy: string; ahora: number; nivel: Nivel | null; /** Frases de las señales; primero, las malas. */ senales: { mal: boolean; x: string }[]; idx: IndiceDia[]; toca: Recomienda | null; plan: DiaPlan[] | null; /** undefined mientras no llega. */ clima?: Clima | null; /** El evento de su pico de forma. */ pico?: string; molestia?: number | null; /** La molestia, para preguntar cómo sigue. */ dolor?: Comentario | null; w?: DatosWhoop | null; /** Lo que le convenía hoy, calculado sin lo que ha hecho hoy. */ tocaba?: Recomienda | null }
/** Un cambio que se propone. No se hace hasta que la persona pulsa. */
export interface Accion { id: string; nombre: string; fecha: string; salida: string; /** También su pico de forma. */ pico: boolean; /** Por qué se mueve, en sus palabras. */ apunte?: Apunte }
export type Tema = 'plan' | 'estado' | 'toca' | 'evento' | 'salidas' | 'alarma' | 'malito' | 'secreto' | 'saludo' | 'tiempo' | 'mover' | 'apunte' | 'recuerdo' | 'tension' | 'resumen' | 'otro';
/** Lo que se ha contado, y dónde se guarda. */
export interface Apunte { tipo: 'salida' | 'evento'; id: string; nombre: string; x: string; s: Senales }
/** Lo que Tudons acaba de preguntar, para entender un «sí» o un «no». */
export type Espera = 'evento' | 'bien' | 'plan' | 'mover' | 'piernas';
export interface Respuesta { tema: Tema; parrafos: string[]; plan: Idea[]; sim: Simula | null; /** Lo que se le da a la IA, además de la respuesta. */ contexto: string; /** Salida de la que habla, para enlazarla. */ salida?: { id: string; nombre: string }; evento?: { id: string; nombre: string }; espera?: Espera; accion?: Accion; apunte?: Apunte; /** La tensión que propone apuntar. */ tension?: { s: number; d: number } }
const mayus = (s: string) => s[0].toUpperCase() + s.slice(1);
export const nombreDia = (d: string, hoy: string) => { const n = num(d) - num(hoy); return n === 0 ? T.hoy : n === 1 ? T.manana : mayus(fe(d, { weekday: 'long', day: 'numeric', month: 'long' })); };
const lista = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);

/** El periodo del pasado del que se habla. */
export function pasado(q: string, hoy: string): { a: string; b: string; n: string } | null {
  const h = num(hoy), lu = h - ((new Date(h * DIA).getUTCDay() + 6) % 7), y = Number(hoy.slice(0, 4)), m = Number(hoy.slice(5, 7)), f = (a: number, b: number) => new Date(Date.UTC(a, b, 1)).toISOString().slice(0, 10), mes = (a: number, k: number) => ({ a: f(a, k), b: iso(Math.min(num(f(a, k + 1)) - 1, h)) });
  if (/\bayer\b/.test(q)) return { a: iso(h - 1), b: iso(h - 1), n: 'ayer' }; if (/\bsemana pasada\b/.test(q)) return { a: iso(lu - 7), b: iso(lu - 1), n: 'la semana pasada' }; if (/\besta semana\b/.test(q)) return { a: iso(lu), b: hoy, n: 'esta semana' };
  if (/\bmes pasado\b/.test(q)) return { ...mes(y, m - 2), n: 'el mes pasado' }; if (/\beste mes\b/.test(q)) return { ...mes(y, m - 1), n: 'este mes' }; if (/\bano pasado\b/.test(q)) return { a: `${y - 1}-01-01`, b: `${y - 1}-12-31`, n: `en ${y - 1}` }; if (/\beste ano\b/.test(q)) return { a: `${y}-01-01`, b: hoy, n: 'este año' };
  const u = /\bultim[oa]s (\d+) (dias|semanas|meses)\b/.exec(q); if (u) { const d = Number(u[1]) * (u[2] === 'dias' ? 1 : u[2] === 'semanas' ? 7 : 30); return { a: iso(h - d), b: hoy, n: `en los últimos ${d} días` }; }
  const M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], k = M.findIndex((x) => new RegExp(`\\b${x}\\b`).test(q)), a = /\b(20\d\d)\b/.exec(q); if (k >= 0) { const an = a ? Number(a[1]) : k + 1 > m ? y - 1 : y; return f(an, k) > hoy ? null : { ...mes(an, k), n: `en ${M[k]}${an !== y ? ` de ${an}` : ''}` }; } if (a && Number(a[1]) <= y) return { a: `${a[1]}-01-01`, b: a[1] === String(y) ? hoy : `${a[1]}-12-31`, n: `en ${a[1]}` };
  return null;
}
type Por = 'km' | 'm' | 'carga' | 'vel' | 'w20' | 'dia';
const por = (q: string): Por | null => (/\b(larg|mas km|mas kilometros|distancia)/.test(q) ? 'km' : /\b(subida|desnivel|puertos?|metros|escalad)/.test(q) ? 'm' : /\b(dur[oa]|cans|exig|carga|costo|machac|fuerte)/.test(q) ? 'carga' : /\b(rapid|veloc)/.test(q) ? 'vel' : /\b(potencia|vatios|20 minutos|ftp)/.test(q) ? 'w20' : /\bultima\b/.test(q) ? 'dia' : null);
const ordena = (l: Salida[], k: Por, c: (s: Salida) => number) => { const f = (s: Salida) => (k === 'km' ? s.resumen.distanciaKm : k === 'm' ? s.resumen.desnivel ?? 0 : k === 'carga' ? c(s) : k === 'vel' ? (s.resumen.distanciaKm >= 20 ? s.resumen.velMedia || 0 : 0) : k === 'w20' ? s.resumen.mejores?.[1200] ?? 0 : s.inicio); return [...l].sort((a, b) => f(b) - f(a)); };

function deEstado(d: Datos): string[] {
  const r: string[] = [], x = d.idx[d.idx.length - 1]; if (x && num(d.hoy) - num(x.dia) <= 1) { const ps = PARTES.filter((p) => x.partes[p]).sort((a, b) => x.partes[a]!.v - x.partes[b]!.v), n = (p: (typeof ps)[number]) => `${t.indiceT.p[p].toLowerCase()} (${x.partes[p]!.v})`, mal = ps.filter((p) => x.partes[p]!.v < 60).slice(0, 2), bien = ps.filter((p) => x.partes[p]!.v >= 70).slice(-2).reverse(); r.push([T.indice(String(x.v), t.indiceT.b[banda(x.v)]), mal.length ? T.frena(lista(mal.map(n))) : '', bien.length ? T.ayuda(lista(bien.map(n))) : ''].filter(Boolean).join(' ')); }
  if (d.nivel) r.push(`${t.forma.t[d.nivel]}. ${t.forma.txt[d.nivel]}`); else r.push(T.sinCuerpo); const mal = d.senales.filter((s) => s.mal); if (mal.length) r.push(mal.slice(0, 2).map((s) => s.x).join(' ')); const u = curva(d.cs, d.hoy).at(-1); if (u) r.push(T.frescura(ent(u.forma), conSigno(u.frescura))); return r;
}
function tocaHoy({ toca: x }: Datos): string | null { return !x ? null : x.tipo === 'evento' ? T.hoyEvento : x.min ? T.hoyToca(t.pico.tipo[x.tipo], horasMin(x.min[0] * 60), horasMin(x.min[1] * 60)) : T.hoyNada; }
/** «De 9:30 a 12:30: entre 8 y 13 °C, viento de hasta 45 km/h y sin lluvia.» */
export const fraseTiempo = (x: TiempoDia, zona?: string) => { const h = (t2: number) => (zona ? horaZona(t2, zona) : horaLocal(t2 / 1000)); return T.tiempo.de(h(x.ini), h(x.fin), ent(x.min), ent(x.max), ent(x.viento), x.mm >= 0.1 ? T.tiempo.lluvia(km1(x.mm)) : T.tiempo.seco); };
export const consejoTiempo = (x: TiempoDia) => [...(x.pegas.length ? x.pegas.slice(0, 2).map((p) => (p.malo ? T.tiempo.malo[p.k] : T.tiempo.ojo[p.k])) : [T.tiempo.bien]), ...(x.mejorHora ? [T.tiempo.hora(horaLocal(x.mejorHora / 1000))] : [])].join(' ');
const corto = (x: TiempoDia) => lista(x.pegas.slice(0, 2).map((p) => T.tiempo.corto[p.k](ent(x.viento))));
/** Añade el tiempo a cada día del plan. Si es peligroso, se cambia el consejo y se busca el primer día bueno por las dos cosas: cuerpo y tiempo. */
export function conTiempo(s: Simula, plan: Idea[], d: Datos): Simula {
  if (!d.clima) return s; return { ...s, dias: s.dias.map((x) => {
    const e = x.hace.find((h) => h.evento)?.evento, ev = e && d.evs.find((y) => y.id === e.id), fuera = x.hace.filter((h) => !['fuerza', 'nadar', 'raqueta'].includes(h.deporte)); if (!fuera.length) return x; const min = fuera.reduce((a, h) => a + h.min, 0), t2 = (ev && ev.fecha === x.dia ? tiempoEvento(d.clima, ev, d.ahora) : null) ?? tiempoCasa(d.clima, d.ss, x.dia, min, d.ahora); if (!t2) return x; if (!malo(t2)) return { ...x, tiempo: t2 };
    const mov = plan.filter((p) => p.dia === x.dia && !p.descanso && p.duerme === undefined), otros = plan.filter((p) => p.dia !== x.dia); let mejor: string | undefined; for (let k = num(x.dia) + 1; k <= num(x.dia) + 7 && mov.length; k++) { const dia = iso(k); if (otros.some((p) => p.dia === dia) || d.evs.some((y) => y.fecha === dia)) continue; const tt = tiempoCasa(d.clima, d.ss, dia, min, d.ahora), q = tt && !malo(tt) ? simula([...otros, ...mov.map((p) => ({ ...p, dia }))], d)?.dias.find((y) => y.dia === dia) : null; if (q?.v === 'adelante') { mejor = dia; break; } }
    return { ...x, tiempo: t2, v: x.v === 'evento' ? 'evento' : 'cambia', motivos: [...x.motivos.filter((m) => m !== 'bien' && m !== 'fresco'), 'tiempo' as const], ...(mejor ? { mejor } : {}) };
  }) };
}
/** Un día en una frase. */
export function fraseDia(x: Simula['dias'][number], hoy: string): string {
  const d = nombreDia(x.dia, hoy), m = lista(x.motivos.map((k) => T.motivo[k])); if (x.v === 'descanso') return `${d}: ${T.v.descanso.toLowerCase()}.`; if (x.v === 'evento') return `${d}: ${T.eventoV(x.hace.find((h) => h.evento)!.evento!.nombre, conSigno(x.amanece))} ${T.lento}${x.tiempo ? ` ${fraseTiempo(x.tiempo)} ${consejoTiempo(x.tiempo)}` : ''}${x.motivos.some((k) => k !== 'tiempo') ? ` ${T.ojo(`${m}.`)}` : ''}`;
  const ti = x.tiempo ? ` ${fraseTiempo(x.tiempo)} ${consejoTiempo(x.tiempo)}` : ''; return `${T.porque(d, T.v[x.v], m)}${ti}${x.tope ? ` ${T.tope(horasMin(x.tope * 60))}` : ''}${x.mejor ? ` ${T.mejor(fe(x.mejor, { weekday: 'long', day: 'numeric' }))}` : ''}`;
}
export const fraseHace = (h: Simula['dias'][number]['hace'][number]) => T.hace(`${mayus(h.evento?.nombre ?? (h.poco ? T.cortaN : T.dep[h.deporte]))}${h.km ? `, ${km1(h.km).replace(',0', '')} km` : ''}${h.m ? `, ${ent(h.m)} m` : ''}${T.ritmo[h.ritmo]}`, horasMin(h.min * 60), ent(h.carga));
function dePlan(s: Simula, hoy: string): string[] { const malos = s.dias.filter((x) => x.v === 'suave' || x.v === 'cambia').length, l = s.dias.filter((x) => x.hace.length || x.v !== 'descanso'); return [`${malos ? T.retoca(malos) : T.todoBien} ${l.map((x) => fraseDia(x, hoy)).join(' ')}`, ...(l.flatMap((x) => x.hace).filter((h) => h.poco).slice(0, 1).map((h) => T.corta(horasMin(h.min * 60)))), ...(s.vuelve ? [T.vuelve(fe(s.vuelve, { weekday: 'long', day: 'numeric', month: 'long' }))] : []), ...(s.dias.length > 3 ? [T.lejos] : [])]; }
const GEN = new Set(['marcha', 'ruta', 'salida', 'vuelta', 'puerto', 'gran', 'fondo', 'evento', 'ciclista', 'bici', 'para', 'sobre', 'desde']);
const nombra = (q: string, evs: Evento[]) => evs.find((e) => llano(e.nombre).split(/[^a-z0-9]+/).some((w) => w.length > 3 && !GEN.has(w) && !/^\d+$/.test(w) && new RegExp(`\\b${w}\\b`).test(q)));
function deEvento(e: Evento, d: Datos): string[] {
  const n = num(e.fecha) - num(d.hoy), c = curva(d.cs, d.hoy, e.fecha).at(-1), x = exige(e, d.ss, d.ahora), r = [T.evento(e.nombre, `${fe(e.fecha, { weekday: 'long', day: 'numeric', month: 'long' })} a las ${e.salida}`, `${n === 0 ? 'hoy' : n === 1 ? 'mañana' : `dentro de ${n} días`}`) + ` ${km1(e.recorrido.distanciaKm)} km${e.recorrido.desnivelPos ? ` y ${ent(e.recorrido.desnivelPos)} m de subida` : ''}.`];
  const ti = tiempoEvento(d.clima, e, d.ahora); if (c) r.push(T.llegas(ent(c.forma), conSigno(c.frescura), T.estado[frescor(c.frescura)])); for (const k of x) if (k.pide > k.tiene && (k.k === 'horas' || k.k === 'subida')) r.push(k.k === 'horas' ? T.pide.horas(horasMin(k.pide * 3600), horasMin(k.tiene * 3600)) : T.pide.subida(ent(k.pide), ent(k.tiene))); if (ti) r.push(`${fraseTiempo(ti, e.zona)} ${consejoTiempo(ti)}${malo(ti) ? ` ${T.tiempo.buscamos}` : ''}`); const co = vivos(e.comentarios).slice(-3); if (co.length) r.push(T.recuerdo.dijiste(co.map((c) => `«${c.x}»`).join(', '))); return r;
}
const climaTx = (d: Datos, prox: Evento[]) => { if (!d.clima) return ''; const l = Array.from({ length: 7 }, (_, i) => iso(num(d.hoy) + i)).flatMap((x) => { const e = prox.find((y) => y.fecha === x), v = (e ? tiempoEvento(d.clima, e, d.ahora) : null) ?? tiempoCasa(d.clima, d.ss, x, 120, d.ahora); return v ? [`${fe(x, { weekday: 'long', day: 'numeric' })}: ${fraseTiempo(v)}${malo(v) ? ' Peligroso para la bici.' : ''}`] : []; }); return l.length ? `TIEMPO A LA HORA DE SALIR:\n${l.join('\n')}` : ''; };
/** Preguntas sobre el tiempo, y qué día conviene. */
function deTiempo(q: string, d: Datos, prox: Evento[]): string[] | null {
  const cual = /\bmejor(?:es)? dias?\b/.test(q) || /\b(que|cual) (?:\w+ ){0,3}dias?\b/.test(q) && /\b(mejor|buen\w*|salir|conviene|recomiend\w+)\b/.test(q); if (!cual && !/\b(que tiempo|tiempo (?:hara|hace|va|para|en)|hace buen tiempo|buen tiempo|mal tiempo|viento|llover\w*|llueve|lluvia|hara (?:frio|calor)|prevision|clima|nevar\w*|nieve|hielo|tormentas?|temperatura (?:hara|hoy|manana))\b/.test(q)) return null;
  const R = T.tiempo; if (!d.clima || (!d.clima.casa && !Object.keys(d.clima.evs).length)) return [R.nada]; const en = (x: string) => { const e = prox.find((y) => y.fecha === x); return (e ? tiempoEvento(d.clima, e, d.ahora) : null) ?? tiempoCasa(d.clima, d.ss, x, 120, d.ahora); };
  if (cual) { const l = Array.from({ length: 7 }, (_, i) => iso(num(d.hoy) + i)).flatMap((x) => { const v = en(x); return v ? [v] : []; }), b = l.filter((v) => !malo(v)).sort((a, c) => a.pena - c.pena).slice(0, 2).sort((a, c) => (a.dia < c.dia ? -1 : 1)); return b.length ? [R.mejores(lista(b.map((v) => (v.dia === d.hoy ? 'hoy' : `el ${fe(v.dia, { weekday: 'long', day: 'numeric' })}`)))), ...b.map((v) => R.dia(nombreDia(v.dia, d.hoy), fraseTiempo(v))), R.cuerpo, R.fuente] : [R.ninguno, R.fuente]; }
  const e = nombra(q, prox) ?? (/\b(evento|marcha|carrera)\b/.test(q) ? prox[0] : undefined), ds = diasDe(q, d.hoy).dias, ver = ds.length ? ds.slice(0, 4) : e ? [e.fecha] : [d.hoy, iso(num(d.hoy) + 1)], r = ver.flatMap((x) => { const v = en(x); return v ? [R.dia(nombreDia(x, d.hoy), `${fraseTiempo(v)} ${consejoTiempo(v)}`)] : ver.length > 1 && x === d.hoy ? [] : [R.lejos(nombreDia(x, d.hoy))]; }); return [...r, R.fuente];
}
/** «Pasa el evento de mañana al día 6», «retrásalo una hora no, a las 10»… Devuelve una propuesta, nunca el cambio hecho. */
function mueve(q0: string, d: Datos, prox: Evento[], espera: Espera | undefined, da: (tema: Tema, p: string[], x?: Partial<Respuesta>) => Respuesta): Respuesta | null {
  const M = T.mover, q = enCifras(q0).replace(/(\d)[.](?=\s|$)/g, '$1'), si = espera === 'mover' && /^(si|vale|claro|venga|ok|dale|por favor)\b/.test(q), verbo = /\b(cambi[aeo]\w*|mueve\w*|muevas|mover\w*|movemos|movamos|pas(?:a|ar|alo|arlo|amos|ame|alo)|aplaz\w*|retras\w*|adelant\w*|pospon\w*|pospuesto|traslad\w*|pon(?:lo|er|erlo)?|dejar?lo|dejalo|reprogram\w*)\b/.test(q), nom = nombra(q, prox), cosa = !!nom || /\b(evento|marcha|carrera|competicion)\b/.test(q) || /(?:cambia|mueve|pasa|aplaza|retrasa|adelanta|pon|deja|mover|pasar|cambiar|aplazar)lo\b/.test(q);
  if (/\b(borra\w*|elimina\w*|quita(?:r|lo)?|cancela\w*)\b/.test(q) && cosa) { const e = nom ?? prox[0]; return e ? da('mover', [M.borrar], { evento: { id: e.id, nombre: e.nombre } }) : null; }
  const ds = diasDe(q.replace(/\ba las? \d{1,2}(?::\d{2})?\b/g, ' '), d.hoy).dias, hm = /\ba las? (\d{1,2})(?::(\d{2}))?\b/.exec(q), hora = hm && Number(hm[1]) < 24 ? `${hm[1].padStart(2, '0')}:${hm[2] ?? '00'}` : null; if (!si && !(verbo && cosa) && !(espera === 'mover' && ds.length)) return null; if (!si && !ds.length && !hora && !/\b(cambi|mueve|mover|movemos|aplaz|retras|adelant|pospon|pospuesto|traslad|reprogram)/.test(q)) return null; if (!prox.length) return da('mover', [T.sinEventos]);
  // El día que coincide con un evento dice cuál es; el otro, a dónde va.
  const origen = ds.length > 1 ? prox.find((e) => ds.includes(e.fecha)) : undefined, solo = ds.length === 1 && !hora ? prox.find((e) => e.fecha === ds[0] && new RegExp('\\b(de|del)\\b').test(q) && !/\b(al|para|a el|hasta)\b/.test(q)) : undefined, e = nom ?? origen ?? solo ?? prox[0], a = ds.find((x) => x !== e.fecha) ?? null, pico = d.pico === e.id, dj = (x: string) => fe(x, { weekday: 'long', day: 'numeric', month: 'long' });
  const propon = (fecha: string, salida: string, antes: string[] = []) => { const ac: Accion = { id: e.id, nombre: e.nombre, fecha, salida, pico }, ti = tiempoEvento(d.clima, e, d.ahora, fecha), c = curva(d.cs, d.hoy, fecha).at(-1); return da('mover', [...antes, fecha === e.fecha ? M.hora(e.nombre, e.salida, salida) : M.pregunto(e.nombre, dj(e.fecha), dj(fecha), salida !== e.salida ? salida : ''), [ti ? `${fraseTiempo(ti, e.zona)} ${consejoTiempo(ti)}` : '', c && fecha !== e.fecha ? T.llegas(ent(c.forma), conSigno(c.frescura), T.estado[frescor(c.frescura)]) : ''].filter(Boolean).join(' ')].filter(Boolean), { accion: ac }); };
  if (a && a < d.hoy) return da('mover', [M.pasado], { espera: 'mover' }); if (a || (hora && hora !== e.salida)) return propon(a ?? e.fecha, hora ?? e.salida); if (hora || (ds.length === 1 && ds[0] === e.fecha && !solo && ds[0] !== d.hoy && nom)) return da('mover', [M.igual(e.nombre)]);
  // Sin día: el primero bueno por el tiempo en el que llegaría al menos igual de fresco.
  for (let k = num(e.fecha) + 1; k <= num(e.fecha) + 8; k++) { const x = iso(k), ti = tiempoEvento(d.clima, e, d.ahora, x); if (ti && !malo(ti) && !prox.some((y) => y.fecha === x)) return propon(x, e.salida, [M.propongo(dj(x))]); }
  return da('mover', [M.aQueDia(e.nombre)], { espera: 'mover' });
}
const INT = /^(?:y |oye |tudons )*(?:que|como|cual(?:es)?|cuando|cuant\w+|por que|donde|quien|puedo|deberia|me toca|llego|hare|dime|sabes|recuerdas|te acuerdas)\b/, PAS = /\b(he|ha|hemos|han|fui|fue|hice|hicimos|sali|salimos|iba|ibamos|tenia|tuve|llevaba|estaba|estuve|acabe|termine|me (?:dolia|dolio|molestaba|costo|canso|senti|encontre|notaba|note)|habia|hubo|hacia|hizo|pinche|pete|subi|baje|sufri|disfrute|comi|bebi|ayer|anteayer|anoche)\b/;
/** La salida de la que habla: por su nombre, por el día o, si no dice nada, la última si es de hoy o de ayer. */
function suSalida(q: string, d: Datos): Salida | string | null {
  const l = d.ss.filter((s) => !s.ejemplo).sort((a, b) => b.inicio - a.inicio), h = num(d.hoy), en = (x: string) => l.filter((s) => diaLocal(s.inicio) === x).sort((a, b) => b.resumen.marcha - a.resumen.marcha)[0], dice = (x: string) => en(x) ?? (x === d.hoy ? 'hoy' : x === iso(h - 1) ? 'ayer' : `el ${fe(x, { weekday: 'long', day: 'numeric', month: 'long' })}`);
  if (/\banteayer\b/.test(q)) return dice(iso(h - 2)); if (/\b(ayer|anoche)\b/.test(q)) return dice(iso(h - 1)); if (/\b(hoy|esta (?:manana|tarde))\b/.test(q)) return dice(d.hoy);
  const M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], f = new RegExp(`\\b(\\d{1,2}) de (${M.join('|')})\\b`).exec(q); if (f) { const y = Number(d.hoy.slice(0, 4)), x = (a: number) => new Date(Date.UTC(a, M.indexOf(f[2]), Number(f[1]))).toISOString().slice(0, 10); return dice(x(y) <= d.hoy ? x(y) : x(y - 1)); }
  const S = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'], w = S.findIndex((x) => new RegExp(`\\b${x}\\b`).test(q)); if (w >= 0) { const a = (new Date(h * DIA).getUTCDay() - w + 7) % 7; return dice(iso(h - (a || 7))); }
  const u = l[0], nom = l.slice(0, 60).find((s) => llano(s.nombre).split(/[^a-z0-9]+/).some((z) => z.length > 4 && !GEN.has(z) && !/^(ciclismo|carretera|manana|tarde|noche|domingo|sabado|lunes|martes|miercoles|jueves|viernes)$/.test(z) && new RegExp(`\\b${z}\\b`).test(q))); if (nom) return nom; if (!u) return null;
  return /\b(ultima|salida|ruta|entreno|etapa)\b/.test(q) || h - num(diaLocal(u.inicio)) <= 1 ? u : null;
}
/** ¿Está contando algo de una salida o de un evento? Las preguntas y los planes no son comentarios. */
export function apunte(frase: string, d: Datos): Apunte | string | null {
  const x = frase.trim(), q = llano(x).replace(/[¡!«»"]/g, ' ').replace(/\s+/g, ' ').trim(); if (x.includes('?') || q.length < 8 || INT.test(q)) return null;
  const s = leeComentario(x), prox = d.evs.filter((e) => !e.ejemplo && e.fecha >= d.hoy).sort((a, b) => (a.fecha < b.fecha ? -1 : 1)), pas = PAS.test(q), sabe = s.e !== undefined || s.p !== undefined || !!s.k || !!s.cura, ds = pas ? [] : diasDe(q, d.hoy).dias;
  const ev = nombra(q, prox) ?? (/\b(evento|marcha|carrera|competicion|quedada)\b/.test(q) ? prox.find((e) => ds.includes(e.fecha)) ?? (pas ? undefined : prox[0]) : undefined), conEv = (e: Evento): Apunte => ({ tipo: 'evento', id: e.id, nombre: e.nombre, x: x.slice(0, 500), s });
  // Un evento que aún no se ha hecho se comenta en el evento; si habla en pasado y ya ha salido, en la salida.
  if (ev && !(pas && ev.fecha === d.hoy)) return conEv(ev); if (!pas && !((s.p || s.k || s.cura) && ds.every((y) => y === d.hoy) && !/\b(salgo|saldre\w*|voy a|vamos a|hare|quiero|ire|pienso)\b|\d ?(?:km|h\b|horas?|min)/.test(q)) && !/\b(ultima salida|salida de (?:hoy|ayer))\b/.test(q)) return null; if (!sabe && !/\b(salida|ruta|entreno|etapa|evento|marcha|bici|puerto|subida|bajada|grupo|grupeta|piernas|rodar|pedale\w+|km|kilometros)\b/.test(q)) return null;
  const u = suSalida(q, d); return typeof u === 'string' ? u : u ? { tipo: 'salida', id: u.id, nombre: u.nombre, x: x.slice(0, 500), s } : null;
}
function diceApunte(a: Apunte, d: Datos): string[] {
  const A = T.apunte, s = a.s, e = a.tipo === 'evento' ? d.evs.find((y) => y.id === a.id)?.fecha : diaLocal(d.ss.find((y) => y.id === a.id)!.inicio), l = [s.e && A.e(s.e), s.p && A.p[s.p], ...(s.k ?? []).map((k) => A.k[k])].filter((y): y is string => !!y); return [[A.en(a.nombre, e === d.hoy ? 'hoy' : fe(e!, { weekday: 'long', day: 'numeric', month: 'long' })), l.length ? A.cuenta(lista(l)) : '', s.cura ? A.cura : s.k?.includes('molestia') ? A.molestia : ''].filter(Boolean).join(' ')];
}
interface Dicho { c: Comentario; n: string; dia: string }
const dichos = (d: Datos): Dicho[] => [...d.ss.flatMap((s) => vivos(s.nota?.c).map((c) => ({ c, n: s.nombre, dia: diaLocal(s.inicio) }))), ...d.evs.flatMap((e) => vivos(e.comentarios).map((c) => ({ c, n: e.nombre, dia: e.fecha })))].sort((a, b) => b.c.t - a.c.t);
/** «¿Qué te dije de la rodilla?» Busca en todo lo que ha contado. */
function recuerda(q: string, d: Datos): string[] | null {
  if (!/\b(te (?:dije|conte|comente|he (?:dicho|contado|comentado))|comentarios|mis notas|que (?:conte|comente|dije|apunte)|recuerdas|te acuerdas)\b/.test(q)) return null; const l = dichos(d), ws = q.split(' ').filter((w) => w.length > 3 && !/^(dije|conte|comente|sobre|dicho|contado|comentado|cuando|recuerdas|acuerdas|comentarios|notas|salida|evento|apunte|ultima|cual|cuales|tengo|hice|todos|todas|alguna|algun)$/.test(w)), pa = pasado(q, d.hoy), b = pa ? l.filter((x) => x.dia >= pa.a && x.dia <= pa.b) : ws.length ? l.filter((x) => { const z = llano(`${x.c.x} ${x.n} ${(x.c.s?.k ?? []).map((k) => T.apunte.k[k]).join(' ')}`); return ws.some((w) => z.includes(w.slice(0, Math.max(4, w.length - 2)))); }) : l;
  return b.length ? b.slice(0, 5).map((x) => T.recuerdo.uno(mayus(fe(x.dia, { weekday: 'long', day: 'numeric', month: 'long' })), x.n, x.c.x)) : [T.recuerdo.nada];
}
/** «Bien», «pesadas, con mucho viento»: la respuesta a cómo ha ido la salida de hoy se guarda en ella, aunque sea una palabra. */
function dePiernas(frase: string, d: Datos): Respuesta | null {
  const x = frase.trim(), q = llano(x).replace(/[¡!.]/g, '').trim(), s0 = d.ss.filter((s) => !s.ejemplo && diaLocal(s.inicio) === d.hoy).sort((a, b) => b.resumen.marcha - a.resumen.marcha)[0]; if (!s0 || x.includes('?') || INT.test(q) || q.length < 2) return null; if (/^(no|nada|luego|paso|ahora no|da igual)$/.test(q)) return { tema: 'apunte', parrafos: [T.mover.nada], plan: [], sim: null, contexto: '', espera: 'plan' };
  const s = leeComentario(x); if (!s.p) { const p = leeComentario(`piernas ${q}`).p ?? (/^(muy |bastante |super |todo )?(bien|genial|perfect\w+|fenomenal|de lujo|estupend\w+)\b/.test(q) ? 'bien' : /^(muy |bastante )?(mal|fatal|regular|floj\w+|cansad\w+|pesad\w+|reventad\w+)\b/.test(q) ? 'mal' : /^normal/.test(q) ? 'normal' : undefined); if (p) s.p = p; } if (!Object.keys(s).length) return null;
  if (/\b(pecho|mare|desmay|aire|palpitaciones|fiebre|vomit)/.test(q) || diasDe(q, d.hoy).dias.some((y) => y > d.hoy)) return null; const a: Apunte = { tipo: 'salida', id: s0.id, nombre: s0.nombre, x: x.slice(0, 500), s }; return { tema: 'apunte', parrafos: diceApunte(a, d), plan: [], sim: null, contexto: '', apunte: a };
}
/** La respuesta y, si ha contado algo de una salida o un evento, dónde se guarda. */
export function responde(frase: string, d: Datos, antes: Idea[] = [], leidas?: Idea[], espera?: Espera): Respuesta {
  const pi = espera === 'piernas' && !leidas ? dePiernas(frase, d) : null; if (pi) return pi;
  const r = nucleo(frase, d, antes, leidas, espera); if (leidas) return r; const a = apunte(frase, d); if (!a) return r; if (typeof a === 'string') return ['otro', 'estado', 'salidas'].includes(r.tema) ? { ...r, tema: 'apunte', parrafos: [T.apunte.sinSalida(a)] } : r;
  if (r.accion) return Object.keys(a.s).length || /\b(porque|por|causa|debido|ya que|es que|culpa)\b/.test(llano(frase)) ? { ...r, accion: { ...r.accion, apunte: a } } : r; if (r.tema === 'mover') return r; if (r.tema === 'tension') return r; if (['alarma', 'malito'].includes(r.tema)) return { ...r, apunte: a };
  // Si además es un plan con cifras, se guarda y se calcula.
  const conCifras = r.sim && r.plan.some((p) => p.km || p.min || p.m || p.ritmo !== 'normal'); return conCifras ? { ...r, apunte: a } : { ...r, tema: 'apunte', parrafos: diceApunte(a, d), plan: [], sim: null, salida: undefined, evento: undefined, espera: undefined, apunte: a };
}
function nucleo(frase: string, d: Datos, antes: Idea[] = [], leidas?: Idea[], espera?: Espera): Respuesta {
  const q = llano(frase).replace(/[¿?¡!«»"]/g, ' ').replace(/\s+/g, ' ').trim(), cargaDe = new Map<number, number>(); d.cs.forEach((c) => cargaDe.set(c.t, c.v)); const ca = (s: Salida) => cargaDe.get(s.inicio * 1000) ?? 0, prox = d.evs.filter((e) => !e.ejemplo && e.fecha >= d.hoy).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const da = (tema: Tema, parrafos: string[], x: Partial<Respuesta> = {}): Respuesta => ({ tema, parrafos, plan: [], sim: null, contexto: contexto(d, prox, ca), ...x });
  if (/\b(dolor\w*|duel\w+|dol(?:ia|io|ido)|pincha\w*|pinchazos?|aprieta|oprime|opresion|presion|molest\w+) (?:\w+ ){0,3}(pecho|corazon|brazo izquierdo)|\b(pecho|corazon) (?:me )?(?:duele|aprieta|oprime)|me (desmay|marea?)\w*|desmay\w+|mareos?\b|falta (?:de |el )?aire|no puedo respirar|palpitaciones|arritmia/.test(q)) return { ...da('alarma', [T.alarma]), contexto: '' };
  if (/\b(fiebre|enfermo|enferma|gripe|covid|vomit\w+|diarrea|me encuentro mal|estoy malo|estoy mala|constipad\w|resfriad\w|catarro)\b/.test(q)) return { ...da('malito', [T.malito]), contexto: '' };
  if (/\b(como (?:se|lo) calcula\w*|formula|receta|pesos?|algoritmo|que es el indice)\b/.test(q) && /\b(indice|tudons|calcul\w+|formula|receta|algoritmo)\b/.test(q)) return da('secreto', [T.secreto]);
  const te = diceTension(llano(frase)); if (te) return da('tension', [t.tension.pregunto(`${te.s}/${te.d}`)], { tension: te });
  const rc = recuerda(q, d); if (rc) return da('recuerdo', rc);
  if (/\b(resumen (?:de|del) (?:dia|hoy)|resume(?:me)? (?:el|mi) dia|como (?:me )?ha ido (?:el dia|mi dia|hoy)|que tal (?:el dia|mi dia|ha ido (?:el dia|hoy)))\b|^resumen$/.test(q)) return { ...resumeDia(d), contexto: '' };
  const mv = leidas ? null : mueve(q, d, prox, espera, da); if (mv) return mv;
  const p = leidas ?? entiende(frase, d.hoy, antes), s0 = p.length ? simula(p, d) : null, sim = s0 && conTiempo(s0, p, d); if (sim) return da('plan', dePlan(sim, d.hoy), { plan: p, sim });
  if (espera && q.length < 60 && !/\b(por que|cual|cuant\w+|como|que)\b/.test(q)) {
    const mal = /\b(no muy|no mucho|regular|mal|cansad\w|floj\w|fatal|pesad\w|agotad\w|reventad\w|hecho polvo)\b/.test(q) || (espera === 'bien' && /^no\b/.test(q)), si = /^(si|vale|claro|venga|ok|dale|por favor|miramos|bien|muy bien|todo bien|genial|perfecto|de lujo)\b/.test(q) || /\bme (?:encuentro|siento) (?:muy )?bien\b/.test(q);
    if (mal) return da('malito', [T.saludo.hazCaso]); if (si && espera === 'evento' && prox[0]) return da('evento', deEvento(prox[0], d), { evento: { id: prox[0].id, nombre: prox[0].nombre } }); if (si) return da('toca', [[T.saludo.meAlegro, tocaHoy(d) ?? '', T.saludo.dime].filter(Boolean).join(' ')], { espera: 'plan' });
  }
  const ti = deTiempo(q, d, prox); if (ti) return da('tiempo', ti);
  const ev = nombra(q, prox) ?? (/\b(evento|marcha|carrera|competicion|objetivo)\b/.test(q) ? prox[0] : undefined), pa = pasado(q, d.hoy), k = por(q), reales = d.ss.filter((s) => !s.ejemplo);
  if (ev && !pa) return da('evento', deEvento(ev, d), { evento: { id: ev.id, nombre: ev.nombre }, ...(malo(tiempoEvento(d.clima, ev, d.ahora)) ? { espera: 'mover' as const } : {}) }); if (/\b(evento|competicion)\b/.test(q) && !prox.length) return da('evento', [T.sinEventos]);
  if (/\b(que (?:hago|hacer|me toca|toca|deberia|entreno|me recomiendas|me aconsejas|puedo hacer)|me toca|recomiend\w+|aconsej\w+|deberia)\b/.test(q)) {
    const ds = diasDe(q, d.hoy).dias, ver = /\bsemana\b/.test(q) ? Array.from({ length: 7 }, (_, i) => iso(num(d.hoy) + i)) : ds.length ? ds : [d.hoy], r: string[] = []; for (const x of ver) { if (x === d.hoy && !/\bsemana\b/.test(q)) { const h = tocaHoy(d); if (h) { r.push(h); continue; } } const e = prox.find((y) => y.fecha === x), z = d.plan?.find((y) => y.dia === x); if (e) r.push(T.tocaD(nombreDia(x, d.hoy), e.nombre, '')); else if (z) r.push(T.tocaD(nombreDia(x, d.hoy), t.pico.tipo[z.tipo], z.min ? horasMin(z.min * 60) : '')); }
    const dos = r.length ? [r.join(' ')] : [T.sinPlan]; if (d.nivel && ver.includes(d.hoy)) dos.push(t.forma.txt[d.nivel]); if (ver.length === 1) { const e = prox.find((y) => y.fecha === ver[0]), x = (e ? tiempoEvento(d.clima, e, d.ahora) : null) ?? tiempoCasa(d.clima, d.ss, ver[0], 120, d.ahora); if (x) dos.push(`${fraseTiempo(x)} ${consejoTiempo(x)}`); } return da('toca', dos);
  }
  if (pa || (k && /\b(salida|ruta|vez|dia|etapa|hice|he hecho|mi|mis)\b/.test(q)) || /\b(salidas?|cuantos? (?:km|kilometros|metros|horas))\b/.test(q)) {
    const g = pa ?? { a: '0000', b: d.hoy, n: 'en total' }, l = reales.filter((s) => { const x = diaLocal(s.inicio); return x >= g.a && x <= g.b; }); if (!l.length) return da('salidas', [T.nadaEn(g.n)]); const o = ordena(l, k ?? 'dia', ca), u = o[0], su = (f: (s: Salida) => number) => l.reduce((a, s) => a + (f(s) || 0), 0), solo = !pa && (k === 'dia' || !k) && /\bultima\b/.test(q);
    const una = (s: Salida, n: string) => T.una(n, s.nombre, fe(diaLocal(s.inicio), { weekday: 'long', day: 'numeric', month: 'long' }), km1(s.resumen.distanciaKm), ent(s.resumen.desnivel ?? 0), horasMin(s.resumen.marcha), ent(ca(s))), tot = T.total(g.n, l.length, ent(su((s) => s.resumen.distanciaKm)), ent(su((s) => s.resumen.desnivel ?? 0)), horasMin(su((s) => s.resumen.marcha))), r = k || l.length === 1 ? [una(u, T.top[k ?? 'dia']), ...(solo || l.length === 1 ? [] : [tot])] : [tot, una(ordena(l, 'carga', ca)[0], T.top.carga)];
    return { ...da('salidas', r, k || l.length === 1 ? { salida: { id: u.id, nombre: u.nombre } } : {}), contexto: `${contexto(d, prox, ca)}\nSalidas ${g.n}:\n${o.slice(0, 10).map((s) => linea(s, ca)).join('\n')}` };
  }
  if (/\b(estoy|estado|indice|cansad\w+|recuper\w+|dormi\w*|duermo|sueno|forma|frescura|fatiga|apretar|descansad\w+|encuentro|cuerpo|pulso|variabilidad|salir hoy|puedo salir|bajado|subido|hola|que tal)\b/.test(q)) return da('estado', [...deEstado(d), ...(tocaHoy(d) ? [tocaHoy(d)!] : [])]);
  return da('otro', [T.nose]);
}
/** Con lo que empieza la charla: lo que hoy se sale de lo suyo, su índice y una pregunta. */
export function saluda(d: Datos): Respuesta {
  const S = T.saludo, x = d.idx.at(-1), bien: string[] = [], mal: string[] = [], r: string[] = [S.hola(new Date(d.ahora).getHours())], prox = d.evs.filter((e) => !e.ejemplo && e.fecha >= d.hoy).sort((a, b) => (a.fecha < b.fecha ? -1 : 1))[0];
  const M: [Medido['k'], number, (a: number, b: number) => number, (v: number) => string, 1 | -1][] = [['dur', 20, (a, b) => a - b, (v) => `${horasMin(v * 60)} h`, 1], ['rec', 8, (a, b) => a - b, (v) => `${ent(v)} %`, 1], ['rep', 2, (a, b) => a - b, (v) => `${ent(v)} lpm`, -1], ['vfc', 8, (a, b) => (a / b - 1) * 100, (v) => `${ent(v)} ms`, 1], ['piel', 0.3, (a, b) => a - b, (v) => `${km1(v)} °C`, -1]];
  if (x?.dia === d.hoy) { const ds = Object.values(x.partes).flatMap((p) => p!.datos); for (const [k, suelo, dif, tx, signo] of M) { const m = ds.find((y) => y.k === k); if (!m || m.suele === null) continue; const q = dif(m.v, m.suele); if (Math.abs(q) < suelo) continue; const f = (q > 0 ? S.mas : S.menos)[k]; if (f) (q * signo > 0 ? bien : mal).push(f(tx(m.v), tx(m.suele))); } }
  if (bien.length || mal.length) r.push(S.hoy(bien.length ? bien[0] : '', lista(mal.slice(0, 2)))); else if (x?.dia === d.hoy) r.push(S.normal); else if (d.idx.length) r.push(S.sinNoche); if (x) r.push(T.indice(String(x.v), t.indiceT.b[banda(x.v)]));
  const av = d.dolor && d.hoy > diaLocal(d.dolor.t / 1000) ? T.recuerdo.aviso(mayus(fe(diaLocal(d.dolor.t / 1000), { weekday: 'long', day: 'numeric' })), d.dolor.x) : null;
  const n = prox ? num(prox.fecha) - num(d.hoy) : 99, ti = prox && n <= 2 ? tiempoEvento(d.clima, prox, d.ahora) : null, espera: Espera = ti && malo(ti) ? 'mover' : n <= 2 ? 'evento' : mal.length > 1 ? 'bien' : 'plan'; r.push(espera === 'mover' ? `${S.evento(prox!.nombre, n === 0 ? T.hoy : n === 1 ? T.manana : `El ${fe(prox!.fecha, { weekday: 'long' })}`).split('. ¿')[0]}. ${T.tiempo.avisa(corto(ti!))} ${T.tiempo.buscamos}` : espera === 'evento' ? S.evento(prox!.nombre, n === 0 ? T.hoy : n === 1 ? T.manana : `El ${fe(prox!.fecha, { weekday: 'long' })}`) : S[espera as 'bien' | 'plan']);
  return { tema: 'saludo', parrafos: [r.slice(0, -1).join(' '), ...(av ? [av] : []), ...(av && (espera === 'plan' || espera === 'bien') ? [] : [r[r.length - 1]])], plan: [], sim: null, contexto: '', espera };
}
const linea = (s: Salida, ca: (s: Salida) => number) => `- ${diaLocal(s.inicio)} ${s.nombre}: ${km1(s.resumen.distanciaKm)} km, ${ent(s.resumen.desnivel ?? 0)} m, ${horasMin(s.resumen.marcha)} h, ${ent(ca(s))} puntos${s.nota?.p ? `, piernas: ${s.nota.p}` : ''}`;
/** Ficha corta de la persona, en texto. Sin la receta del índice ni identificadores. */
function contexto(d: Datos, prox: Evento[], ca: (s: Salida) => number): string {
  const l = d.ss.filter((s) => !s.ejemplo).sort((a, b) => b.inicio - a.inicio), y = d.hoy.slice(0, 4), an = l.filter((s) => diaLocal(s.inicio).startsWith(y)), u = [...d.idx].slice(-7).map((x) => `${fe(x.dia, { weekday: 'short', day: 'numeric' })} ${x.v}`).join(', ');
  return [`Hoy es ${fe(d.hoy, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.`, 'ESTADO:', ...deEstado(d), ...d.senales.filter((s) => !s.mal).slice(0, 4).map((s) => s.x), u && `Índice de los últimos días: ${u}. 70 es su día habitual.`, tocaHoy(d) ?? '', d.plan?.length ? `PLAN DE ENTRENO: ${d.plan.slice(0, 7).map((x) => `${fe(x.dia, { weekday: 'long', day: 'numeric' })}: ${t.pico.tipo[x.tipo].toLowerCase()}${x.min ? ` ${horasMin(x.min * 60)} h` : ''}`).join('; ')}.` : '', prox.length ? `PRÓXIMOS EVENTOS: ${prox.slice(0, 4).map((e) => `${e.nombre}, ${fe(e.fecha, { day: 'numeric', month: 'long' })}, ${km1(e.recorrido.distanciaKm)} km${e.recorrido.desnivelPos ? ` y ${ent(e.recorrido.desnivelPos)} m` : ''}`).join('; ')}.` : 'Sin eventos próximos.', climaTx(d, prox), dichos(d).length ? `LO QUE HA CONTADO:\n${dichos(d).slice(0, 8).map((x) => `- ${x.dia}, ${x.n}: ${x.c.x.slice(0, 160)}`).join('\n')}` : '', an.length ? `Este año: ${an.length} salidas y ${ent(an.reduce((a, s) => a + s.resumen.distanciaKm, 0))} km.` : '', `ÚLTIMAS SALIDAS:\n${l.slice(0, 6).map((s) => linea(s, ca)).join('\n')}`].filter(Boolean).join('\n');
}
