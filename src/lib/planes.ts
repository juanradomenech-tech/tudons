import type { Carga, Nivel } from './forma';
import { curva } from './forma42';
import { llano } from './llano';
import { cargaDia } from './pico';
import { ritmo } from './preparacion';
import type { Evento } from './eventos';
import type { TiempoDia } from './clima';
import type { Salida } from './salidas';
/**
 * Lo que alguien dice que va a hacer, en español y sin IA, y cómo quedaría su cuerpo: se entiende la frase, se estima la carga con sus propias salidas y se simula día a día.
 * El consejo sale de aquí; la IA del iPhone solo lo cuenta.
 */
const DIA = 864e5, num = (d: string) => Math.round(Date.parse(`${d}T00:00Z`) / DIA), iso = (n: number) => new Date(n * DIA).toISOString().slice(0, 10), sem = (d: string) => new Date(`${d}T12:00Z`).getUTCDay();
export type Ritmo = 'suave' | 'normal' | 'fuerte';
export type Deporte = 'bici' | 'andar' | 'monte' | 'correr' | 'fuerza' | 'raqueta' | 'nadar';
export interface Idea { dia: string; deporte: Deporte; km?: number; m?: number; min?: number; ritmo: Ritmo; descanso?: boolean; /** «No haré mucho»: sale, pero corto. Sin cifras, la mitad de lo suyo. */ poco?: boolean; /** Horas que va a dormir la noche que acaba ese día. */ duerme?: number }
export { llano };
const SEM = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'], MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], N: Record<string, string> = { una: '1', un: '1', dos: '2', tres: '3', cuatro: '4', cinco: '5', seis: '6', siete: '7', ocho: '8' };
const DEP: [Deporte, RegExp][] = [['monte', /senderis|trekking|monte\b|montana a pie|excursion/], ['andar', /\b(andar|caminar|caminata|pasear?|paseo a pie)/], ['correr', /\b(correr|corro|carrera a pie|trote)/], ['fuerza', /gimnasio|\bgym\b|pesas|\bfuerza\b/], ['raqueta', /padel|tenis|futbol|baloncesto/], ['nadar', /\bnad(ar|o)|piscina/]];
const SALE = /\b(salgo|salir|salida|bici|ruta|entren\w*|rodar|ruedo|rodaje|marcha|puertos?|series|hacer|hago|hare|grupeta|etapa|rodillo|evento|competicion)\b/;
/** «1.200» son mil doscientos; «1,5» y «7.5», decimales. */
const n = (s: string) => Number(/^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s.replace(',', '.'));
const U = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciseis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidos', 'veintitres', 'veinticuatro', 'veinticinco', 'veintiseis', 'veintisiete', 'veintiocho', 'veintinueve', 'treinta', 'treinta y uno'];
/** «el día seis», «el seis de enero», «a las diez»: al dictar, los números llegan en letras. */
export const enCifras = (q: string) => q.replace(new RegExp(`\\b(dia|a las?|al?|el|del|para el) (${[...U].reverse().join('|')}|primero)\\b(?! (?:km|kilometros|horas?|dias))`, 'g'), (_, a, b) => `${a} ${b === 'primero' ? 1 : U.indexOf(b)}`).replace(/\b(\d{1,2}) y media\b/g, '$1:30').replace(/\b(\d{1,2}) y cuarto\b/g, '$1:15');
/** Los días que nombra un trozo de frase, y el trozo sin ellos. */
export function diasDe(t: string, hoy: string): { dias: string[]; resto: string } {
  const h = num(hoy), ds: number[] = []; let r = ` ${t} `; const quita = (x: RegExp, f: (m: RegExpExecArray) => number[]) => { let m: RegExpExecArray | null; while ((m = x.exec(r))) { ds.push(...f(m)); r = r.slice(0, m.index) + ' ' + r.slice(m.index + m[0].length); } }, prox = (d: number, desde = h) => desde + (((d - sem(iso(desde)) + 7) % 7) || 7);
  const S = `(${SEM.join('|')}|sabados|domingos)`, q = (x: string) => SEM.indexOf(x.replace(/^(sabado|domingo)s$/, '$1'));
  quita(new RegExp(`\\bde(?:l)? ${S} a(?:l)? ${S}\\b`), (m) => { const a = prox(q(m[1])), b = prox(q(m[2]), a); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });
  quita(/\b(?:los|estos)? ?proximos (\d) dias\b/, (m) => Array.from({ length: Number(m[1]) }, (_, i) => h + 1 + i));
  quita(/\b(?:el|este|en el)? ?(?:proximo )?(?:fin de semana|finde)\b/, () => (sem(hoy) === 6 ? [h, h + 1] : sem(hoy) === 0 ? [h] : [prox(6), prox(6) + 1]));
  quita(/\bpasado manana\b/, () => [h + 2]); quita(/\b(?:esta|hoy por la) (?:manana|tarde|noche)\b/, () => [h]); quita(/\b(?:por|de) la manana\b/, () => []); quita(/\bmanana\b/, () => [h + 1]); quita(/\bhoy\b/, () => [h]); quita(/\b(?:dentro de|en) (\d+) dias\b/, (m) => [h + Number(m[1])]);
  quita(new RegExp(`\\b(?:${S} )?(?:el |dia )*(\\d{1,2}) de (${MES.join('|')})\\b`), (m) => { const y = Number(hoy.slice(0, 4)), k = (a: number) => num(new Date(Date.UTC(a, MES.indexOf(m[3]), Number(m[2]))).toISOString().slice(0, 10)); return [k(y) >= h ? k(y) : k(y + 1)]; });
  quita(new RegExp(`\\b(?:el |este |proximo )*${S}(?: que viene| proximo)?\\b`), (m) => [prox(q(m[1]))]);
  quita(/\b(?:el dia|al dia|del dia|dia|el|al|del) (\d{1,2})\b(?! ?(?:km|kilometros|k|m|metros|h|horas?|min|%))/, (m) => { const d = Number(m[1]); for (let k = h; k < h + 32; k++) if (Number(iso(k).slice(8)) === d) return [k]; return []; });
  return { dias: [...new Set(ds)].sort((a, b) => a - b).map(iso), resto: r.replace(/\s+/g, ' ').trim() };
}
const POCO = /\bno (?:voy a |creo que )?(?:hacer|hare|haga|hago|salir|saldre|rodar|rodare) (?:much[oa]s?|demasiad\w+|gran cosa)\b|\b(?:hare|hacer|hago|saldre|salir|rodar|rodare) (?:muy )?poc[oa]s?\b|\b(?:poca cosa|poquit[oa]|algo cort[oa]|un rat(?:o|ito)\b(?! largo)|salidita|vueltecita|(?:salida|vuelta|ruta) (?:muy )?cort[ao]|pocos (?:km|kms|kilometros))\b/;
type Trozo = Omit<Idea, 'dia' | 'ritmo' | 'deporte'> & { ritmo?: Ritmo; deporte?: Deporte; sale?: boolean; /** La noche ya dormida. */ ya?: boolean };
function cuanto(r: string): Trozo {
  const r0 = r, o: Trozo = {}, toma = (x: RegExp, f: (m: RegExpExecArray) => void) => { const m = x.exec(r); if (m) { f(m); r = r.replace(m[0], ' '); } }, D = '(\\d+(?:[.,]\\d+)*)';
  if (/\b(dorm|duerm)/.test(r)) { toma(new RegExp(`${D} ?(?:h|horas?)\\b(\\+media)?`), (m) => { o.duerme = n(m[1]) + (m[2] ? 0.5 : 0); }); if (/\bdormi(do)?\b/.test(r0)) o.ya = true; if (o.duerme === undefined && !o.ya && /\b(poco|mal)\b/.test(r)) o.duerme = 5; return o; }
  toma(new RegExp(`${D} ?(?:km|kms|kilometros|k)\\b`), (m) => { o.km = n(m[1]); }); toma(new RegExp(`${D} ?(?:m|mts|metros|d\\+)(?![a-z])`), (m) => { const v = n(m[1]); if (v >= 50) o.m = v; });
  toma(/(\d{1,2}):(\d{2})(?: ?h| horas)?\b/, (m) => { if (!/\ba las? $/.test(r.slice(0, m.index))) o.min = Number(m[1]) * 60 + Number(m[2]); }); toma(new RegExp(`${D} ?(?:h|horas?)\\b ?(?:\\+media|(\\d{1,2}) ?min\\w*)?`), (m) => { o.min = Math.round(n(m[1]) * 60 + (/media/.test(m[0]) ? 30 : Number(m[2] ?? 0))); }); toma(/\bmedia hora\b/, () => { o.min = 30; }); toma(/\bhora\+media\b/, () => { o.min = 90; }); toma(/(\d{2,3}) ?(?:min|minutos)\b/, (m) => { o.min = Number(m[1]); });
  for (const [k, x] of DEP) if (x.test(r)) { o.deporte = k; break; }
  if (/\b(suave|suavecito|tranqui\w*|recuperacion|facil|flojo|sin forzar|calma)\b/.test(r)) o.ritmo = 'suave'; else if (/\b(fuerte|series|intens\w+|a tope|dur[oa]s?|competir|competicion|umbral|a fuego|test)\b/.test(r)) o.ritmo = 'fuerte'; else if (/\b(normal|ritmo medio|fondo)\b/.test(r)) o.ritmo = 'normal';
  if (POCO.test(r)) o.poco = true; else if (/\bdescans|\bno (salgo|saldre|voy a salir|hago|hare|toco)|\bdia libre\b|\bsin bici\b|\bparo\b|\bparar\b/.test(r)) o.descanso = true; if (SALE.test(r)) o.sale = true;
  if (o.km === undefined && o.min === undefined) { const m = /(?:^| )(\d{2,3})(?: |$)/.exec(r); if (m && Number(m[1]) >= 15) o.km = Number(m[1]); }
  return o;
}
const dice = (t: Trozo) => t.km !== undefined || t.m !== undefined || t.min !== undefined || !!t.ritmo || !!t.descanso || !!t.poco || !!t.deporte || t.duerme !== undefined;
/** La frase, en días. `antes`: el plan de la pregunta anterior, para «¿y si lo hago el domingo?». */
export function entiende(frase: string, hoy: string, antes: Idea[] = []): Idea[] {
  const t = enCifras(llano(frase).replace(/[¿?¡!()«»"]/g, ' ')).replace(/\b(una|un|dos|tres|cuatro|cinco|seis|siete|ocho)(?= (?:horas?|dias)\b)/g, (x) => N[x]).replace(/ y media\b/g, '+media').replace(/ y pico\b/g, '');
  // Del pasado no se hace un plan.
  const pasado = /\b(ayer|hice|fue|fui|hicimos|he hecho|me (?:canso|costo)|pasad[oa]s?(?! manana)|ultim[oa]s?|llevo|subi|sali)\b/.test(t);
  const trozos = t.split(/(?<!\d)[.,;:]|[.,;:](?!\d)| y (?!\d+ ?min)| e | luego | despues | pero /).map((x) => x.trim()).filter(Boolean).map((x) => { const d = diasDe(x, hoy); return { dias: d.dias, q: cuanto(d.resto) }; }), sueno: Idea[] = [];
  const g: { dias: string[]; q: Trozo }[] = []; let suelto: Trozo | null = null;
  // Lo que se va a dormir cuenta para el día en que uno se levanta.
  for (const x of trozos) if (x.q.duerme !== undefined && (x.dias.length || x.q.ya || /\b(dormire|voy a dormir)\b/.test(t))) sueno.push({ dia: x.q.ya ? hoy : iso(num(x.dias[0] ?? hoy) + 1), deporte: 'bici', ritmo: 'normal', duerme: x.q.duerme });
  for (const x of trozos) { if (x.q.duerme !== undefined) continue; const u = g[g.length - 1]; if (x.dias.length) { if (u && !dice(u.q) && !u.q.sale) { u.dias.push(...x.dias); u.q = x.q; } else g.push({ dias: [...x.dias], q: x.q }); if (suelto) { const z = g[g.length - 1]; z.q = { ...suelto, ...z.q }; suelto = null; } } else if (dice(x.q) || x.q.sale) { if (u) u.q = { ...u.q, ...x.q }; else suelto = { ...(suelto ?? {}), ...x.q }; } }
  if (pasado && !g.length && !sueno.length) return []; const base = antes.filter((x) => !x.descanso && x.duerme === undefined), otra = base.length === 1 ? base[0] : null;
  if (suelto && (suelto.km !== undefined || suelto.m !== undefined || suelto.min !== undefined)) g.push({ dias: [otra?.dia ?? hoy], q: suelto });
  else if (suelto?.ritmo && otra && /\b(y si|mejor|entonces)\b/.test(t)) g.push({ dias: [otra.dia], q: { ...otra, ...suelto } });
  // «Mañana» a secas solo es un plan si sigue a otro. «¿Qué hago mañana?» pide consejo: no propone nada.
  const pide = /\b(que (?:hago|hacer|me toca|toca|deberia|me recomiendas|me aconsejas)|me toca|como (?:llego|voy|llegare)|llego bien)\b/.test(t), v: Idea[] = [...sueno];
  for (const { dias, q } of g) { const sig = !dice(q) && otra && /\by si\b|\b(?:mejor|cambio|paso)\b/.test(t); if (!dice(q) && !sig && (pide || !q.sale)) continue; for (const dia of dias) { const { sale: _, ya: __, ...r } = q, b = sig ? { ...otra!, ...r } : r; v.push({ ...b, dia, deporte: b.deporte ?? 'bici', ritmo: b.ritmo ?? 'normal' }); } }
  // Una idea por día y cosa; dormir va aparte.
  const m = new Map<string, Idea>(); for (const x of v) m.set(`${x.dia}${x.duerme !== undefined ? 'z' : x.deporte}`, x); return [...m.values()].filter((x) => num(x.dia) >= num(hoy) && num(x.dia) <= num(hoy) + 60).sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0));
}

/** Puntos de carga por hora de lo que no es bici. Aproximados: se dice. */
const HORA: Record<Exclude<Deporte, 'bici'>, number> = { andar: 18, monte: 38, correr: 65, fuerza: 35, raqueta: 45, nadar: 45 }, VEL: Partial<Record<Deporte, number>> = { andar: 5, monte: 3.5, correr: 10, nadar: 2.2 }, F: Record<Ritmo, number> = { suave: 0.72, normal: 1, fuerte: 1.3 };
const med = (l: number[]) => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length ? (s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2) : 0; };
/** Horas de su ritmo: tantas por km y tantas por metro subido, ajustadas con sus salidas del último año. */
export function suRitmo(ss: Salida[], ahora: number): { km: number; m: number } {
  let a = 0, b = 0, c = 0, d = 0, e = 0, k = 0; for (const s of ss) { const r = s.resumen; if (s.ejemplo || s.inicio * 1000 < ahora - 365 * DIA || s.inicio * 1000 > ahora || r.distanciaKm < 15 || !r.marcha) continue; const h = r.marcha / 3600, x = r.distanciaKm, y = r.desnivel ?? 0; a += x * x; b += x * y; c += y * y; d += x * h; e += y * h; k++; }
  if (k < 5) return { km: 1 / 27, m: 1 / 2000 }; const det = a * c - b * b, p = (d * c - e * b) / det, q = (a * e - b * d) / det; return det > 0 && p > 1 / 45 && p < 1 / 12 && q >= 0 && q < 1 / 400 ? { km: p, m: q } : { km: d / a, m: 0 };
}
export interface Base { ss: Salida[]; cs: Carga[]; evs: Evento[]; nivel: Nivel | null; /** Días desde que contó una molestia que sigue. */ molestia?: number | null; hoy: string; ahora: number }
export type Veredicto = 'adelante' | 'suave' | 'cambia' | 'descanso' | 'evento';
export type Motivo = 'cuerpo' | 'cansado' | 'grande' | 'racha' | 'evento' | 'sueno' | 'tiempo' | 'molestia' | 'fresco' | 'bien';
export interface Hace { poco?: boolean; deporte: Deporte; min: number; km?: number; m?: number; ritmo: Ritmo; carga: number; evento?: { id: string; nombre: string } }
export interface DiaSim { dia: string; hace: Hace[]; /** Lo ya hecho hoy. */ hecho: number; carga: number; /** Frescura al levantarse ese día y el siguiente. */ amanece: number; manana: number; forma: number; v: Veredicto; motivos: Motivo[]; /** Si conviene bajar: minutos en bici, suave. */ tope?: number; mejor?: string; duerme?: number; /** El tiempo a la hora de salir. */ tiempo?: TiempoDia }
export interface Simula { dias: DiaSim[]; /** Carga de un día suyo normal en bici, y la mayor de las últimas seis semanas. */ normal: number; maxima: number; /** Primer día en el que vuelve a amanecer con frescura de −10 o más. */ vuelve: string | null }
export function estima(x: Idea, b: Base, porHora: number, normal: number, r = suRitmo(b.ss, b.ahora)): Hace {
  const bici = x.deporte === 'bici'; let h = x.min !== undefined ? x.min / 60 : 0; if (!h && (x.km || x.m)) h = bici ? (x.km ?? (x.m! / 1000) * 55) * r.km + (x.m ?? 0) * r.m : (x.km ?? 0) / (VEL[x.deporte] ?? 6) + (x.m ?? 0) / 600; if (!h) h = bici ? (porHora ? normal / porHora : 1.5) * (x.poco ? 0.5 : 1) : 1; if (!bici && !x.min && !x.km) h = 1;
  return { ...(x.poco && bici && !x.km && !x.min ? { poco: true } : {}), deporte: x.deporte, min: Math.round((h * 60) / 5) * 5, km: x.km, m: x.m, ritmo: x.ritmo, carga: Math.round(h * (bici ? porHora || 50 : HORA[x.deporte as Exclude<Deporte, 'bici'>]) * F[x.ritmo]) };
}
const PARTE: Record<Nivel, number> = { afloja: 0.35, calma: 0.6, normal: 1.2, aprieta: 1.5 };
/** Simula desde hoy hasta dos días después del último del plan. Los eventos apuntados cuentan, salvo que diga otra cosa para ese día. */
export function simula(plan: Idea[], b: Base): Simula | null {
  const c = curva(b.cs, b.hoy), z = c[c.length - 1], ay = c[c.length - 2]; if (!z || !ay || !plan.length) return null;
  const h = num(b.hoy), porHora = ritmo({ ss: b.ss, cs: b.cs }, b.ahora), m = cargaDia(b.cs), ult = [...m].filter(([d, v]) => num(d) < h && num(d) >= h - 42 && v >= 15).map(([, v]) => v), normal = Math.round(med(ult) || porHora * 1.5), maxima = Math.round(Math.max(normal, ...ult)), r = suRitmo(b.ss, b.ahora), fin = Math.max(...plan.map((x) => num(x.dia)));
  const evs = new Map<string, Evento>(); for (const e of b.evs) if (!e.ejemplo && num(e.fecha) >= h && !evs.has(e.fecha)) evs.set(e.fecha, e);
  const hace = (d: string): Hace[] => { const l = plan.filter((x) => x.dia === d && x.duerme === undefined), e = evs.get(d), suyo = l.find((x) => x.deporte === 'bici'); const q = l.filter((x) => !x.descanso && !(x === suyo && e && !x.poco && x.km === undefined && x.min === undefined && x.m === undefined)).map((x) => estima(x, b, porHora, normal, r)); const igual = suyo && e && suyo.km !== undefined && Math.abs(suyo.km - e.recorrido.distanciaKm) < 0.1 * e.recorrido.distanciaKm;
    if (igual) q.find((x) => x.deporte === 'bici')!.evento = { id: e.id, nombre: e.nombre }; else if (e && !l.some((x) => x.descanso) && (!suyo || (!suyo.poco && suyo.km === undefined && suyo.min === undefined && suyo.m === undefined))) { const x = estima({ dia: d, deporte: 'bici', ritmo: suyo?.ritmo ?? 'normal', km: e.recorrido.distanciaKm, m: e.recorrido.desnivelPos ?? undefined, min: e.objetivoMin ?? undefined }, b, porHora, normal, r); q.push({ ...x, evento: { id: e.id, nombre: e.nombre } }); } return q; };
  const corre = (desde: { f: number; t: number }, k0: number, k1: number, carga: (k: number) => number) => { let { f, t } = desde; const o: { a: number; f: number; t: number }[] = []; for (let k = k0; k <= k1; k++) { const a = f - t, v = carga(k); f += (v - f) / 42; t += (v - t) / 7; o.push({ a, f, t }); } return o; };
  const hecho = m.get(b.hoy) ?? 0, hs = new Map<number, Hace[]>(); for (let k = h; k <= fin + 2; k++) hs.set(k, hace(iso(k))); const cargaK = (k: number) => (k === h ? hecho : 0) + (hs.get(k) ?? []).reduce((q, x) => q + x.carga, 0), cu = corre({ f: ay.forma, t: ay.fatiga }, h, fin + 40, cargaK);
  const dias: DiaSim[] = []; let seguidos = 0; while ((m.get(iso(h - 1 - seguidos)) ?? 0) >= 20) seguidos++;
  for (let k = h; k <= fin; k++) {
    const d = iso(k), l = hs.get(k)!, e = l.some((x) => x.evento), i = k - h, x = cu[i], duerme = plan.find((q) => q.dia === d && q.duerme !== undefined)?.duerme, bici = l.reduce((q, y) => q + y.carga, 0), carga = cargaK(k), mot: Motivo[] = []; seguidos = carga >= 20 ? seguidos + 1 : 0;
    // Cómo está hoy pesa hoy y mañana; más allá manda la simulación, porque nadie sabe cómo dormirá.
    const niv = i <= 1 ? b.nivel : null; let tope = Infinity, grave = false;
    if (niv === 'afloja' || niv === 'calma') { const q = PARTE[niv] * normal * (i ? 1.25 : 1); if (bici > q) { mot.push('cuerpo'); tope = Math.min(tope, q); if (niv === 'afloja' && i === 0 && bici > normal * 0.9) grave = true; } }
    if (x.a < -30 && bici > normal * 0.6) { mot.push('cansado'); tope = Math.min(tope, normal * 0.5); if (x.a < -40 && bici > normal) grave = true; }
    if (bici > maxima * 1.3) { mot.push('grande'); tope = Math.min(tope, maxima * 1.1); }
    if (seguidos > 6 && bici >= 20) { mot.push('racha'); tope = Math.min(tope, normal * 0.35); if (bici > normal * 0.6) grave = true; }
    if (duerme !== undefined && duerme < 6 && bici > normal * 0.6) { mot.push('sueno'); tope = Math.min(tope, normal * 0.6); }
    // Una molestia reciente pide ir suave unos días: no se diagnostica, solo se tiene en cuenta.
    if (b.molestia !== undefined && b.molestia !== null && b.molestia + i <= 4 && bici > normal * 0.6) { mot.push('molestia'); tope = Math.min(tope, normal * 0.5); }
    const ev = [...evs.values()].find((q) => num(q.fecha) > k && num(q.fecha) <= k + 2 && !plan.some((y) => y.dia === q.fecha && y.descanso)); if (ev && !e && bici > normal * 0.5) { mot.push('evento'); tope = Math.min(tope, normal * 0.4); grave = true; }
    const v: Veredicto = !l.length ? 'descanso' : e ? 'evento' : !mot.length ? 'adelante' : grave ? 'cambia' : 'suave'; if (v === 'adelante') mot.push(x.a > 5 ? 'fresco' : 'bien');
    const y: DiaSim = { dia: d, hace: l, hecho, carga, amanece: x.a, manana: cu[i + 1].a, forma: x.f, v, motivos: mot, ...(duerme !== undefined ? { duerme } : {}) }; if (k > h) y.hecho = 0; if (v === 'suave' || v === 'cambia') y.tope = Math.max(20, Math.round(((tope / 42) * 60) / 5) * 5);
    if (v === 'cambia') { for (let q = h; q <= h + 10; q++) { if (q === k || (hs.get(q) ?? hace(iso(q))).length) continue; if ([...evs.values()].some((w) => num(w.fecha) > q && num(w.fecha) <= q + 2)) continue; const s = corre({ f: ay.forma, t: ay.fatiga }, h, q, (w) => (w === k ? cargaK(w) - bici : cargaK(w)))[q - h]; if (s.a >= -15 && (q > h + 1 || b.nivel === 'normal' || b.nivel === 'aprieta' || !b.nivel) && q > k) { y.mejor = iso(q); break; } } }
    dias.push(y);
  }
  const i = cu.findIndex((x, k) => h + k > fin && x.a >= -10); return { dias, normal, maxima, vuelve: i >= 0 && cu[fin - h + 1].a < -10 ? iso(h + i) : null };
}
