import { t } from '../i18n/es';
import { curva, frescor } from './forma42';
import type { Carga, Nivel } from './forma';
import type { Evento } from './eventos';
import { conSigno, diaLocal, ent, horasMin, km1 } from './formato';
import type { Recomienda } from './hoy';
import { banda, PARTES, type IndiceDia, type Medido } from './indiceTudons';
import type { DiaPlan } from './pico';
import { diasDe, entiende, llano, simula, type Idea, type Simula } from './planes';
import { exige } from './preparacion';
import type { Salida } from './salidas';
/** Qué se pregunta y la respuesta que calcula Tudons. En el iPhone, la IA de Apple la cuenta con sus palabras; en la web se enseña tal cual. */
const T = t.pregunta, DIA = 864e5, num = (d: string) => Math.round(Date.parse(`${d}T00:00Z`) / DIA), iso = (n: number) => new Date(n * DIA).toISOString().slice(0, 10), fe = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`));
export interface Datos { ss: Salida[]; cs: Carga[]; evs: Evento[]; hoy: string; ahora: number; nivel: Nivel | null; /** Frases de las señales; primero, las malas. */ senales: { mal: boolean; x: string }[]; idx: IndiceDia[]; toca: Recomienda | null; plan: DiaPlan[] | null }
export type Tema = 'plan' | 'estado' | 'toca' | 'evento' | 'salidas' | 'alarma' | 'malito' | 'secreto' | 'saludo' | 'otro';
/** Lo que Tudons acaba de preguntar, para entender un «sí» o un «no». */
export type Espera = 'evento' | 'bien' | 'plan';
export interface Respuesta { tema: Tema; parrafos: string[]; plan: Idea[]; sim: Simula | null; /** Lo que se le da a la IA, además de la respuesta. */ contexto: string; /** Salida de la que habla, para enlazarla. */ salida?: { id: string; nombre: string }; evento?: { id: string; nombre: string }; espera?: Espera }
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
/** Un día del plan, en una frase. */
export function fraseDia(x: Simula['dias'][number], hoy: string): string {
  const d = nombreDia(x.dia, hoy), m = lista(x.motivos.map((k) => T.motivo[k])); if (x.v === 'descanso') return `${d}: ${T.v.descanso.toLowerCase()}.`; if (x.v === 'evento') return `${d}: ${T.eventoV(x.hace.find((h) => h.evento)!.evento!.nombre, conSigno(x.amanece))} ${T.lento}${x.motivos.length ? ` ${T.ojo(`${m}.`)}` : ''}`;
  return `${T.porque(d, T.v[x.v], m)}${x.tope ? ` ${T.tope(horasMin(x.tope * 60))}` : ''}${x.mejor ? ` ${T.mejor(fe(x.mejor, { weekday: 'long', day: 'numeric' }))}` : ''}`;
}
export const fraseHace = (h: Simula['dias'][number]['hace'][number]) => T.hace(`${mayus(h.evento?.nombre ?? T.dep[h.deporte])}${h.km ? `, ${km1(h.km).replace(',0', '')} km` : ''}${h.m ? `, ${ent(h.m)} m` : ''}${T.ritmo[h.ritmo]}`, horasMin(h.min * 60), ent(h.carga));
function dePlan(s: Simula, hoy: string): string[] { const malos = s.dias.filter((x) => x.v === 'suave' || x.v === 'cambia').length, l = s.dias.filter((x) => x.hace.length || x.v !== 'descanso'); return [`${malos ? T.retoca(malos) : T.todoBien} ${l.map((x) => fraseDia(x, hoy)).join(' ')}`, ...(s.vuelve ? [T.vuelve(fe(s.vuelve, { weekday: 'long', day: 'numeric', month: 'long' }))] : []), ...(s.dias.length > 3 ? [T.lejos] : [])]; }
const GEN = new Set(['marcha', 'ruta', 'salida', 'vuelta', 'puerto', 'gran', 'fondo', 'evento', 'ciclista', 'bici', 'para', 'sobre', 'desde']);
const nombra = (q: string, evs: Evento[]) => evs.find((e) => llano(e.nombre).split(/[^a-z0-9]+/).some((w) => w.length > 3 && !GEN.has(w) && !/^\d+$/.test(w) && new RegExp(`\\b${w}\\b`).test(q)));
function deEvento(e: Evento, d: Datos): string[] {
  const n = num(e.fecha) - num(d.hoy), c = curva(d.cs, d.hoy, e.fecha).at(-1), x = exige(e, d.ss, d.ahora), r = [T.evento(e.nombre, `${fe(e.fecha, { weekday: 'long', day: 'numeric', month: 'long' })} a las ${e.salida}`, `${n === 0 ? 'hoy' : n === 1 ? 'mañana' : `dentro de ${n} días`}`) + ` ${km1(e.recorrido.distanciaKm)} km${e.recorrido.desnivelPos ? ` y ${ent(e.recorrido.desnivelPos)} m de subida` : ''}.`];
  if (c) r.push(T.llegas(ent(c.forma), conSigno(c.frescura), T.estado[frescor(c.frescura)])); for (const k of x) if (k.pide > k.tiene && (k.k === 'horas' || k.k === 'subida')) r.push(k.k === 'horas' ? T.pide.horas(horasMin(k.pide * 3600), horasMin(k.tiene * 3600)) : T.pide.subida(ent(k.pide), ent(k.tiene))); return r;
}
export function responde(frase: string, d: Datos, antes: Idea[] = [], leidas?: Idea[], espera?: Espera): Respuesta {
  const q = llano(frase).replace(/[¿?¡!«»"]/g, ' ').replace(/\s+/g, ' ').trim(), cargaDe = new Map<number, number>(); d.cs.forEach((c) => cargaDe.set(c.t, c.v)); const ca = (s: Salida) => cargaDe.get(s.inicio * 1000) ?? 0, prox = d.evs.filter((e) => !e.ejemplo && e.fecha >= d.hoy).sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const da = (tema: Tema, parrafos: string[], x: Partial<Respuesta> = {}): Respuesta => ({ tema, parrafos, plan: [], sim: null, contexto: contexto(d, prox, ca), ...x });
  if (/\b(dolor|pincha\w*|opresion|presion) (?:\w+ ){0,3}(pecho|corazon|brazo izquierdo)|me (desmay|marea?)\w*|desmay\w+|mareos?\b|falta (?:de |el )?aire|no puedo respirar|palpitaciones|arritmia/.test(q)) return { ...da('alarma', [T.alarma]), contexto: '' };
  if (/\b(fiebre|enfermo|enferma|gripe|covid|vomit\w+|diarrea|me encuentro mal|estoy malo|estoy mala|constipad\w|resfriad\w|catarro)\b/.test(q)) return { ...da('malito', [T.malito]), contexto: '' };
  if (/\b(como (?:se|lo) calcula\w*|formula|receta|pesos?|algoritmo|que es el indice)\b/.test(q) && /\b(indice|tudons|calcul\w+|formula|receta|algoritmo)\b/.test(q)) return da('secreto', [T.secreto]);
  const p = leidas ?? entiende(frase, d.hoy, antes), sim = p.length ? simula(p, d) : null; if (sim) return da('plan', dePlan(sim, d.hoy), { plan: p, sim });
  if (espera && q.length < 60 && !/\b(por que|cual|cuant\w+|como|que)\b/.test(q)) {
    const mal = /\b(no muy|no mucho|regular|mal|cansad\w|floj\w|fatal|pesad\w|agotad\w|reventad\w|hecho polvo)\b/.test(q) || (espera === 'bien' && /^no\b/.test(q)), si = /^(si|vale|claro|venga|ok|dale|por favor|miramos|bien|muy bien|todo bien|genial|perfecto|de lujo)\b/.test(q) || /\bme (?:encuentro|siento) (?:muy )?bien\b/.test(q);
    if (mal) return da('malito', [T.saludo.hazCaso]); if (si && espera === 'evento' && prox[0]) return da('evento', deEvento(prox[0], d), { evento: { id: prox[0].id, nombre: prox[0].nombre } }); if (si) return da('toca', [[T.saludo.meAlegro, tocaHoy(d) ?? '', T.saludo.dime].filter(Boolean).join(' ')], { espera: 'plan' });
  }
  const ev = nombra(q, prox) ?? (/\b(evento|marcha|carrera|competicion|objetivo)\b/.test(q) ? prox[0] : undefined), pa = pasado(q, d.hoy), k = por(q), reales = d.ss.filter((s) => !s.ejemplo);
  if (ev && !pa) return da('evento', deEvento(ev, d), { evento: { id: ev.id, nombre: ev.nombre } }); if (/\b(evento|competicion)\b/.test(q) && !prox.length) return da('evento', [T.sinEventos]);
  if (/\b(que (?:hago|hacer|me toca|toca|deberia|entreno|me recomiendas|me aconsejas|puedo hacer)|me toca|recomiend\w+|aconsej\w+|deberia)\b/.test(q)) {
    const ds = diasDe(q, d.hoy).dias, ver = /\bsemana\b/.test(q) ? Array.from({ length: 7 }, (_, i) => iso(num(d.hoy) + i)) : ds.length ? ds : [d.hoy], r: string[] = []; for (const x of ver) { if (x === d.hoy && !/\bsemana\b/.test(q)) { const h = tocaHoy(d); if (h) { r.push(h); continue; } } const e = prox.find((y) => y.fecha === x), z = d.plan?.find((y) => y.dia === x); if (e) r.push(T.tocaD(nombreDia(x, d.hoy), e.nombre, '')); else if (z) r.push(T.tocaD(nombreDia(x, d.hoy), t.pico.tipo[z.tipo], z.min ? horasMin(z.min * 60) : '')); }
    const dos = r.length ? [r.join(' ')] : [T.sinPlan]; if (d.nivel && ver.includes(d.hoy)) dos.push(t.forma.txt[d.nivel]); return da('toca', dos);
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
  const n = prox ? num(prox.fecha) - num(d.hoy) : 99, espera: Espera = n <= 2 ? 'evento' : mal.length > 1 ? 'bien' : 'plan'; r.push(espera === 'evento' ? S.evento(prox!.nombre, n === 0 ? T.hoy : n === 1 ? T.manana : `El ${fe(prox!.fecha, { weekday: 'long' })}`) : S[espera]);
  return { tema: 'saludo', parrafos: [r.slice(0, -1).join(' '), r[r.length - 1]], plan: [], sim: null, contexto: '', espera };
}
const linea = (s: Salida, ca: (s: Salida) => number) => `- ${diaLocal(s.inicio)} ${s.nombre}: ${km1(s.resumen.distanciaKm)} km, ${ent(s.resumen.desnivel ?? 0)} m, ${horasMin(s.resumen.marcha)} h, ${ent(ca(s))} puntos${s.nota?.p ? `, piernas: ${s.nota.p}` : ''}`;
/** Ficha corta de la persona, en texto. Sin la receta del índice ni identificadores. */
function contexto(d: Datos, prox: Evento[], ca: (s: Salida) => number): string {
  const l = d.ss.filter((s) => !s.ejemplo).sort((a, b) => b.inicio - a.inicio), y = d.hoy.slice(0, 4), an = l.filter((s) => diaLocal(s.inicio).startsWith(y)), u = [...d.idx].slice(-7).map((x) => `${fe(x.dia, { weekday: 'short', day: 'numeric' })} ${x.v}`).join(', ');
  return [`Hoy es ${fe(d.hoy, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.`, 'ESTADO:', ...deEstado(d), ...d.senales.filter((s) => !s.mal).slice(0, 4).map((s) => s.x), u && `Índice de los últimos días: ${u}. 70 es su día habitual.`, tocaHoy(d) ?? '', d.plan?.length ? `PLAN DE ENTRENO: ${d.plan.slice(0, 7).map((x) => `${fe(x.dia, { weekday: 'long', day: 'numeric' })}: ${t.pico.tipo[x.tipo].toLowerCase()}${x.min ? ` ${horasMin(x.min * 60)} h` : ''}`).join('; ')}.` : '', prox.length ? `PRÓXIMOS EVENTOS: ${prox.slice(0, 4).map((e) => `${e.nombre}, ${fe(e.fecha, { day: 'numeric', month: 'long' })}, ${km1(e.recorrido.distanciaKm)} km${e.recorrido.desnivelPos ? ` y ${ent(e.recorrido.desnivelPos)} m` : ''}`).join('; ')}.` : 'Sin eventos próximos.', an.length ? `Este año: ${an.length} salidas y ${ent(an.reduce((a, s) => a + s.resumen.distanciaKm, 0))} km.` : '', `ÚLTIMAS SALIDAS:\n${l.slice(0, 6).map((s) => linea(s, ca)).join('\n')}`].filter(Boolean).join('\n');
}
