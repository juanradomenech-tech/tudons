import type { Ciclista } from '@tudons/core';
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
export function tocaba({ ss, cs, yo, evs, w, modelo }: Datos & { yo: Ciclista; evs: Evento[]; w: DatosWhoop | null | undefined; modelo: Modelo }, dia: string): (Hoy & { d0: DiaPlan }) | null {
  const pico = picoDe(yo.pico, dia), delDia = (ss ?? []).filter((s) => diaLocal(s.inicio) === dia); if (!pico || !delDia.length) return null;
  const ahora = Math.min(...delDia.map((s) => s.inicio * 1000)), antes = cs.filter((c) => c.t < ahora), porHora = ritmo({ ss, cs }, ahora);
  const p = planear({ cs: antes, porHora, usual: horasSem({ ss }, ahora), hoy: dia, pico, fijos: fijosDe(evs, dia, pico.fecha, porHora), modelo, ultimoTest: yo.tests?.filter((x) => x.dia < dia).at(-1)?.dia }); if (!p) return null; const d0 = p.dias[0];
  const wd = w && { ...w, dias: Object.fromEntries(Object.entries(w.dias ?? {}).filter(([, d]) => (d.s?.fin ?? d.c?.ini ?? Infinity) <= ahora)) };
  return { ...hoyToca(d0, forma(antes, wd, ahora, d0.forma - d0.fatiga)?.nivel ?? null), d0 };
}
export interface Momento { punta: number; forma: number; fatiga: number }
export interface Situacion { carga: number; estimada: boolean; pulso?: boolean; /** Carga y horas del día entero, con todas sus salidas. */ dia: { carga: number; seg: number; n: number }; antes: Momento | null; despues: Momento | null; /** Carga media de las salidas de las seis semanas de antes. */ media: { v: number; n: number } | null }
export function situacion({ ss, cs }: Datos, s: Salida, modelo?: Aprendido['modelo']): Situacion | null {
  const t = s.inicio * 1000, c = cs.find((x) => x.t === t); if (!c) return null; const dia = diaLocal(s.inicio), del = (ss ?? []).filter((x) => !x.ejemplo && diaLocal(x.inicio) === dia), h = historia(cs, mas(dia, 1), modelo), prev = cs.filter((x) => x.t < t && x.t > t - 42 * DIA);
  return { carga: c.v, estimada: c.estimada, pulso: c.pulso, dia: { carga: cs.filter((x) => diaLocal(x.t / 1000) === dia).reduce((q, x) => q + x.v, 0), seg: del.reduce((q, x) => q + x.resumen.marcha, 0), n: del.length }, antes: h.length > 1 ? h[h.length - 2] : null, despues: h.length > 1 ? h[h.length - 1] : null, media: prev.length >= 5 ? { v: prev.reduce((q, x) => q + x.v, 0) / prev.length, n: prev.length } : null };
}
