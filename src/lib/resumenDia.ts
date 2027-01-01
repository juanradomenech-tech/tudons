import { aUtc } from '@tudons/core';
import { t } from '../i18n/es';
import { malo, tiempoCasa, tiempoEvento } from './clima';
import { vivos } from './comentarios';
import { consejoTiempo, fraseTiempo, type Datos, type Respuesta } from './consulta';
import { diaLocal, ent, horaLocal, horasMin, km1 } from './formato';
import { noche } from './hoy';
import { diasOrdenados, mediaDe } from './whoop';
/**
 * Cómo ha ido el día y qué conviene ahora. Por la noche abre la charla; a otras horas, si se pide.
 * Todo sale de sus datos: lo que falta no se dice, y de lo viejo se dice la hora. Describe y aconseja, no diagnostica.
 */
const R = t.resumenDia, DIA = 864e5, hm = (min: number) => `${horasMin(min * 60)} h`;
/** De 20:00 a medianoche se enseña solo. */
export const DESDE = 20;
export const esNoche = (ahora: number) => new Date(ahora).getHours() >= DESDE;
export function resumeDia(d: Datos): Omit<Respuesta, 'contexto'> {
  const r: string[] = [], tarde = esNoche(d.ahora), man = new Date(Date.parse(`${d.hoy}T12:00Z`) + DIA).toISOString().slice(0, 10), v = new Map(d.cs.map((c) => [c.t, c.v]));
  // Lo hecho: salidas y esfuerzo del día.
  const ss = d.ss.filter((s) => !s.ejemplo && diaLocal(s.inicio) === d.hoy).sort((a, b) => b.resumen.marcha - a.resumen.marcha), su = (f: (s: (typeof ss)[number]) => number) => ss.reduce((a, s) => a + (f(s) || 0), 0), carga = su((s) => v.get(s.inicio * 1000) ?? 0), toca = d.tocaba;
  const l = d.w ? diasOrdenados(d.w) : [], u = l.find((x) => x.s?.fin && diaLocal(x.s.fin / 1000) === d.hoy), esf = u && !u.c?.fin ? u.c?.esf : undefined, ult = d.w?.estado?.ultima, vieja = ult && d.ahora - ult > 2 * 36e5 ? horaLocal(ult / 1000) : '', descanso = !!toca && !toca.min && toca.tipo !== 'evento';
  const hecho = ss.length ? R.salida(ss.length, km1(su((s) => s.resumen.distanciaKm)), horasMin(su((s) => s.resumen.marcha)), ent(su((s) => s.resumen.desnivel ?? 0)), carga >= 1 ? ent(carga) : '') : descanso ? R.descanso : R.sinSalida;
  const e0 = toca?.esf, rango = e0 && e0[1] - e0[0] < 2 ? [(e0[0] + e0[1]) / 2 - 1, (e0[0] + e0[1]) / 2 + 1] : e0, como = esf !== undefined && rango ? (esf < rango[0] ? 'menos' : esf > rango[1] ? 'mas' : 'bien') : null;
  r.push([como === 'bien' && ss.length ? R.clavado : '', hecho, esf !== undefined ? R.esf(km1(esf), como && rango ? R.rango[como](km1(rango[0]), km1(rango[1])) : '', vieja) : ''].filter(Boolean).join(' '));
  // Cómo llegaba hoy el cuerpo, y el sueño que debe.
  if (u) { const ant = l.slice(l.indexOf(u) + 1, l.indexOf(u) + 31), m = mediaDe(ant, (x) => x.r?.p), deu = u.s?.deu ?? 0, a = u.r?.p !== undefined ? R.rec(ent(u.r.p), m === null ? '' : ent(m)) : '', b = deu >= 30 ? R.deuda(hm(Math.round(deu))) : ''; const q = [a, b].filter(Boolean); if (q.length) r.push(`${q.join(' ')}${deu >= 60 ? ` ${R.duerme}` : ''}`); }
  // Esta noche.
  const ev = d.evs.find((e) => !e.ejemplo && e.fecha === man), n = tarde ? noche(d.w, d.ahora, ev ? aUtc(ev.fecha, ev.salida, ev.zona) : null, DESDE) : null;
  if (n) { const H = (x: number) => horaLocal(x / 1000); r.push(`${n.quedan === null ? R.cama(H(n.cama), hm(Math.round(n.necesita))) : R.ya(hm(Math.round(n.quedan / 5) * 5))} ${n.evento ? R.madruga(H(n.arriba)) : R.siempre(H(n.arriba))} ${R.luz}`); } else if (tarde && !d.w) r.push(R.luz);
  if (tarde && su((s) => s.resumen.marcha) >= 5400) r.push(R.cena);
  // Mañana: el evento, lo que toca en el plan o cómo está el cuerpo, con el tiempo.
  const z = d.plan?.find((x) => x.dia === man), ti = (ev ? tiempoEvento(d.clima, ev, d.ahora) : null) ?? tiempoCasa(d.clima, d.ss, man, 120, d.ahora), feo = malo(ti), calma = d.nivel === 'afloja' || d.nivel === 'calma';
  const q = ev ? R.evento(ev.nombre, ev.salida) : feo ? (z && z.tipo !== 'descanso' ? R.tocaMal(t.pico.tipo[z.tipo].toLowerCase()) : R.mal) : z ? `${R.toca(t.pico.tipo[z.tipo].toLowerCase(), z.min ? hm(z.min) : '')}${calma && !['descanso', 'suave'].includes(z.tipo) ? ` ${R.calma}` : ''}` : d.nivel ? (calma ? R.calma : carga > 0 || d.nivel === 'normal' ? R.normal : R.libre) : '';
  const mn = [q, ti ? `${fraseTiempo(ti, ev?.zona)} ${consejoTiempo(ti)}` : '', ev && !feo ? R.prepara : ''].filter(Boolean).join(' '); if (mn) r.push(`${R.manana} ${mn}`);
  const s0 = ss[0], sabe = s0 && (s0.nota?.p || vivos(s0.nota?.c).length), espera = ev && feo ? 'mover' as const : s0 && !sabe ? 'piernas' as const : 'plan' as const; r.push(espera === 'mover' ? t.pregunta.tiempo.buscamos : espera === 'piernas' ? R.piernas : ti || q ? R.plan : t.pregunta.saludo.plan);
  return { tema: 'resumen', parrafos: r, plan: [], sim: null, espera, ...(s0 ? { salida: { id: s0.id, nombre: s0.nombre } } : {}) };
}
const V = 'tudons-resumen-visto';
export const visto = (hoy: string) => { try { return localStorage.getItem(V) === hoy; } catch { return true; } };
export const marcaVisto = (hoy: string) => { try { localStorage.setItem(V, hoy); } catch { /* sin espacio */ } };
