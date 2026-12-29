import type { Posicion } from './directo';
import { repartirTiempo, segundosHastaCorte } from './tiempos';
import type { PuntoRecorrido, Recorrido, TipoPunto } from './tipos';

/** Paso real por un punto. `dif` en segundos frente al objetivo: positivo, por detrás. `corte`: segundos de margen. */
export interface Paso { ids: string[]; nombre: string; km: number; t: number; objetivo: number | null; dif: number | null; corte: number | null; /** Segundos desde la salida, contados como en el objetivo: sin las paradas si se cuenta desde que se echa a rodar. */ llevas?: number; meta?: true }
/** Desde cuándo se cuenta el tiempo: al echar a rodar o a la hora oficial de salida. */
export type Desde = 'salgo' | 'oficial';
/** `parado` y `antes`: ms en pausa en total y los que ya había al salir. */
export interface Memoria { salio: number | null; hechos: string[]; parado?: number; antes?: number }
const CERCA_KM = 0.15, HORA = 3600_000;
export const META = 'meta';

/**
 * Avisa al cruzar cada punto, con la hora interpolada entre dos lecturas del GPS.
 * «salgo»: se cuenta desde que se echa a rodar y el reloj se para en las paradas, como la autopausa del ciclocomputador.
 * «oficial»: el objetivo son las horas de la lista y salir tarde cuenta, siempre que se salga a menos de una hora de la hora oficial.
 */
export function crearPasos(r: Recorrido, puntos: PuntoRecorrido[], objetivoSeg: number | null, salidaMs: number, salida: string, previa: Memoria | null, desde: Desde) {
  const plan = objetivoSeg ? repartirTiempo(r, objetivoSeg) : null, mem: Memoria = previa ? { salio: previa.salio, hechos: [...previa.hechos], parado: previa.parado ?? 0, antes: previa.antes ?? 0 } : { salio: null, hechos: [], parado: 0, antes: 0 };
  const lista = [...puntos].filter((p) => p.km > 0.05 && p.km < r.distanciaKm - 0.05).sort((a, b) => a.km - b.km); let ant: Posicion | null = null, primera: Posicion | null = null, arranque = 0, parArr = 0, parAnt = mem.parado!;
  const oficial = () => desde === 'oficial' && mem.salio !== null && Math.abs(mem.salio - salidaMs) <= HORA, cero = () => (oficial() ? salidaMs : mem.salio!);
  /** Hora a la que tocaba pasar. En pausa, se retrasa con el ciclista. */
  const objetivo = (km: number, parado: number) => (plan && mem.salio !== null ? cero() + plan(km) * 1000 + (oficial() || desde === 'oficial' ? 0 : parado - mem.antes!) : null);
  const llevas = (t: number, parado: number) => Math.max(0, (t - cero() - (oficial() || desde === 'oficial' ? 0 : parado - mem.antes!)) / 1000);
  return {
    memoria: mem,
    /** Diferencia ahora mismo, en segundos. */
    ahora: (p: Posicion) => { const o = p.km > 0.3 ? objetivo(p.km, mem.parado!) : null; return o === null ? null : (p.t - o) / 1000; },
    /** Segundos desde la salida ahora mismo; null si aún no ha salido. */
    lleva: (p: Posicion) => (mem.salio === null ? null : llevas(p.t, mem.parado!)),
    /** `parado`: ms en pausa hasta esta lectura. */
    lee(p: Posicion, parado = 0): Paso[] {
      primera ??= p; const a = ant ?? p, pA = parAnt; ant = p; parAnt = mem.parado = Math.max(parado, mem.parado!);
      if (mem.salio === null) { if (p.km - primera.km <= 0.015 || !arranque) { arranque = p.t; parArr = parAnt; } if (p.km - primera.km < 0.1 && p.km < 0.3) return []; mem.salio = primera.km > 0.3 ? p.ini : arranque; mem.antes = primera.km > 0.3 ? 0 : parArr; }
      const cruce = (km: number) => (p.km > a.km ? a.t + ((Math.max(km, a.km) - a.km) / (p.km - a.km)) * (p.t - a.t) : p.t), par = (km: number) => (p.km > a.km ? pA + ((Math.max(km, a.km) - a.km) / (p.km - a.km)) * (parAnt - pA) : parAnt), res: Paso[] = [];
      for (const q of lista) {
        if (p.km < q.km || mem.hechos.includes(q.id)) continue;
        // Los puntos del mismo sitio, como un control con avituallamiento, dan un solo aviso.
        const t = cruce(q.km), o = objetivo(q.km, par(q.km)), junto = lista.filter((x) => x.km >= q.km && x.km - q.km < CERCA_KM && !mem.hechos.includes(x.id));
        const cortes = junto.map((x) => segundosHastaCorte(salida, x)).filter((c) => c !== null); mem.hechos.push(...junto.map((x) => x.id));
        res.push({ ids: junto.map((x) => x.id), nombre: junto.map((x) => x.nombre).join(' y '), km: q.km, t, llevas: llevas(t, par(q.km)), objetivo: o, dif: o === null ? null : (t - o) / 1000, corte: cortes.length && oficial() ? Math.min(...cortes) - (t - salidaMs) / 1000 : null });
      }
      if (p.estado === 'meta' && !mem.hechos.includes(META)) { mem.hechos.push(META); const o = objetivo(r.distanciaKm, parAnt); res.push({ ids: [META], nombre: '', km: r.distanciaKm, t: p.t, llevas: llevas(p.t, parAnt), objetivo: o, dif: o === null ? null : (p.t - o) / 1000, corte: null, meta: true }); }
      return res;
    },
  };
}

/** Los GPX no dicen qué es cada marca: se deduce del nombre, y se puede cambiar. */
export function tipoDeNombre(n: string): TipoPunto {
  const x = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return /avitu|aigua|agua|comida|feed/.test(x) ? 'avituallamiento' : /^(bar|cafe|cafeteria)\b/.test(x) ? 'bar' : /gasolinera/.test(x) ? 'gasolinera' : /fuente/.test(x) ? 'fuente' : /cierre|corte|limite horario/.test(x) ? 'corte' : /control|crono/.test(x) ? 'control' : 'otro';
}
