import { buscarPuertos, repartirTiempo, type Ciclista } from '@tudons/core';
import { horasDe } from './comida';
import type { Evento } from './eventos';
import { forma, type Carga } from './forma';
import { diaLocal } from './formato';
import { historia, hoyToca, planear, type Aprendido, type DiaPlan, type Hoy, type Modelo } from './pico';
import type { Salida } from './salidas';
import type { DatosWhoop } from './whoop';
/** Lo que una salida supuso en la preparación: cómo se llegaba, qué tocaba y cuánto cargó. Con los mismos cálculos que la portada. */
const DIA = 864e5, mas = (d: string, n: number) => new Date(Date.parse(`${d}T00:00Z`) + n * DIA).toISOString().slice(0, 10);
interface Datos { ss: Salida[] | null; cs: Carga[] }
const horas = (ss: Salida[] | null, a: number, b: number) => (ss ?? []).filter((s) => s.inicio * 1000 > a && s.inicio * 1000 < b).reduce((q, s) => q + s.resumen.marcha / 3600, 0);
/** Carga por hora habitual: los últimos 90 días o, si apenas hay, todo. */
export const ritmo = ({ ss, cs }: Datos, ahora = Date.now()) => { const de = (d: number) => { const a = ahora - d * DIA, h = horas(ss, a, ahora); return h > 5 ? cs.filter((x) => x.t > a && x.t < ahora).reduce((q, x) => q + x.v, 0) / h : 0; }; return de(90) || de(36500); };
export const horasSem = ({ ss }: Pick<Datos, 'ss'>, ahora = Date.now()) => horas(ss, ahora - 42 * DIA, ahora) / 6;
/** Lo que pide el evento del pico, junto a la salida más larga de las últimas seis semanas. */
export function metaDe(evs: Evento[], pico: { evento?: string; fecha: string } | null | undefined, ss: Salida[] | null, ahora = Date.now()) { const e = pico && evs.find((x) => x.id === pico.evento && x.fecha === pico.fecha); return e ? { horas: horasDe(e), larga: Math.max(0, ...(ss ?? []).filter((s) => s.inicio * 1000 < ahora && s.inicio * 1000 > ahora - 42 * DIA).map((s) => s.resumen.marcha / 3600)) } : null; }
export interface Exige { k: 'horas' | 'subida' | 'puerto'; pide: number; tiene: number }
/** Duración, metros y puerto más largo del evento, frente a lo más que ha hecho en una salida de las últimas seis semanas. */
export function exige(ev: Evento, ss: Salida[], ahora = Date.now()): Exige[] {
  const l = ss.filter((s) => s.inicio * 1000 > ahora - 42 * DIA && s.inicio * 1000 < ahora), h = horasDe(ev), sube = ev.recorrido.desnivelPos ?? 0, f = repartirTiempo(ev.recorrido, h * 3600), p = Math.max(0, ...buscarPuertos(ev.recorrido).map((x) => (f(x.finKm) - f(x.iniKm)) / 60)), max = (g: (s: Salida) => number) => Math.max(0, ...l.map(g).filter((x) => x >= 0));
  return [{ k: 'horas', pide: h, tiene: max((s) => s.resumen.marcha / 3600) }, ...(sube >= 200 ? [{ k: 'subida' as const, pide: sube, tiene: max((s) => s.resumen.desnivel ?? 0) }] : []), ...(p >= 8 ? [{ k: 'puerto' as const, pide: p, tiene: max((s) => Math.max(0, ...s.resumen.puertos.map((x) => x.seg / 60))) }] : [])];
}
export interface Cumplido { dias: number; tocaba: number; hecho: number; /** Punta que se preveía para hoy hace una semana, y la de ahora. */ previsto: number | null; real: number | null }
/** Lo que tocaba y lo que se ha hecho en los últimos siete días completos con plan. Hacen falta tres. */
export function cumplido(x: Todo, hoy: string): Cumplido | null {
  const l: { t: number; h: number }[] = []; let previsto: number | null = null;
  for (let i = 1; i <= 7; i++) { const d = mas(hoy, -i), p = delPlan(x, d); if (!p) break; l.push({ t: p.carga, h: x.cs.filter((c) => diaLocal(c.t / 1000) === d).reduce((q, c) => q + c.v, 0) }); if (i === 7) previsto = p.dias[7]?.punta ?? null; }
  if (l.length < 3) return null; const h = historia(x.cs, hoy, x.modelo); return { dias: l.length, tocaba: l.reduce((q, y) => q + y.t, 0), hecho: l.reduce((q, y) => q + y.h, 0), previsto, real: h.length ? h[h.length - 1].punta : null };
}
/** Los eventos cuentan como su día fuerte, también el de hoy cuando ya se ha corrido. */
export const fijosDe = (evs: Evento[], dia: string, fecha: string | undefined, porHora: number) => evs.filter((e) => !e.ejemplo && e.fecha >= dia && e.fecha !== fecha).map((e) => ({ dia: e.fecha, carga: (e.objetivoMin ? e.objetivoMin / 60 : e.recorrido.distanciaKm / 22) * porHora * 1.05 }));

type Pico = NonNullable<Ciclista['pico']>;
/** Los planes puestos antes de guardar esta fecha son del primer día en que hubo planes. */
const PRIMER = '2026-12-28';
/** El plan que estaba en marcha un día. Los de antes se guardan al cambiarlo: así una salida se compara con lo que tocaba entonces. */
export function picoDe(p: Ciclista['pico'], dia: string): Omit<Pico, 'antes'> | null { if (!p) return null; const x = dia >= (p.desde ?? PRIMER) ? p : (p.antes ?? []).find((a) => dia >= a.desde && dia < a.hasta); return x && x.fecha > dia ? x : null; }
/** El plan nuevo, con los anteriores apuntados. Los cambios del mismo día no cuentan. */
export function cambiaPico(viejo: Ciclista['pico'], nuevo: Pico, hoy: string): Pico {
  const { antes = [], ...v } = viejo ?? ({} as Partial<Pico>), desde = v.desde ?? PRIMER; return { fecha: nuevo.fecha, ...(nuevo.evento ? { evento: nuevo.evento } : {}), libres: nuevo.libres, horas: nuevo.horas, desde: hoy, antes: (v.fecha && desde < hoy ? [...antes, { fecha: v.fecha, libres: v.libres ?? [], horas: v.horas ?? null, desde, hasta: hoy }] : antes).slice(-20) };
}
/** Lo que tocaba el día de una salida, visto justo antes de salir. */
type Todo = Datos & { yo: Ciclista; evs: Evento[]; w: DatosWhoop | null | undefined; modelo: Modelo };
export function tocaba(x: Todo, dia: string): (Hoy & { d0: DiaPlan }) | null { return (x.ss ?? []).some((s) => diaLocal(s.inicio) === dia) ? delPlan(x, dia) : null; }
/** Lo que decía el plan un día, se saliera o no, y los días que preveía desde entonces. */
export function delPlan({ ss, cs, yo, evs, w, modelo }: Todo, dia: string): (Hoy & { d0: DiaPlan; dias: DiaPlan[] }) | null {
  const pico = picoDe(yo.pico, dia), delDia = (ss ?? []).filter((s) => diaLocal(s.inicio) === dia); if (!pico) return null;
  const ahora = delDia.length ? Math.min(...delDia.map((s) => s.inicio * 1000)) : new Date(`${dia}T12:00`).getTime(), antes = cs.filter((c) => c.t < ahora), porHora = ritmo({ ss, cs }, ahora);
  const p = planear({ cs: antes, porHora, usual: horasSem({ ss }, ahora), hoy: dia, pico, fijos: fijosDe(evs, dia, pico.fecha, porHora), modelo, ultimoTest: yo.tests?.filter((x) => x.dia < dia).at(-1)?.dia, meta: metaDe(evs, pico, ss, ahora) }); if (!p) return null; const d0 = p.dias[0];
  const wd = w && { ...w, dias: Object.fromEntries(Object.entries(w.dias ?? {}).filter(([, d]) => (d.s?.fin ?? d.c?.ini ?? Infinity) <= ahora)) };
  return { ...hoyToca(d0, forma(antes, wd, ahora, d0.forma - d0.fatiga)?.nivel ?? null), d0, dias: p.dias };
}
export interface Momento { punta: number; forma: number; fatiga: number }
export interface Situacion { carga: number; estimada: boolean; pulso?: boolean; /** Carga y horas del día entero, con todas sus salidas. */ dia: { carga: number; seg: number; n: number }; antes: Momento | null; despues: Momento | null; /** Carga media de las salidas de las seis semanas de antes. */ media: { v: number; n: number } | null }
export function situacion({ ss, cs }: Datos, s: Salida, modelo?: Aprendido['modelo']): Situacion | null {
  const t = s.inicio * 1000, c = cs.find((x) => x.t === t); if (!c) return null; const dia = diaLocal(s.inicio), del = (ss ?? []).filter((x) => !x.ejemplo && diaLocal(x.inicio) === dia), h = historia(cs, mas(dia, 1), modelo), prev = cs.filter((x) => x.t < t && x.t > t - 42 * DIA);
  return { carga: c.v, estimada: c.estimada, pulso: c.pulso, dia: { carga: cs.filter((x) => diaLocal(x.t / 1000) === dia).reduce((q, x) => q + x.v, 0), seg: del.reduce((q, x) => q + x.resumen.marcha, 0), n: del.length }, antes: h.length > 1 ? h[h.length - 2] : null, despues: h.length > 1 ? h[h.length - 1] : null, media: prev.length >= 5 ? { v: prev.reduce((q, x) => q + x.v, 0) / prev.length, n: prev.length } : null };
}
