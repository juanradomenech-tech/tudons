import { useEffect, useState } from 'react';
import { aUtc, carga, compararConEvento, META, type Paso, type Realizado } from '@tudons/core';
import { alLlegar } from './cambios';
import { cuentaDesde, type Evento } from './eventos';
import { hoyIso } from './formato';
import { deducir, leerCiclista, leerSalidas, leerSeries, type Salida } from './salidas';

export interface Hecho { x: Realizado; s: Salida; carga: number | null; peso: number | null }
/** Pasos que guardó el iPhone durante el directo. Sirven mientras no llega la grabación del ciclocomputador. */
export function pasosDelDirecto(ev: Evento): Paso[] {
  if (!ev.nube) return [];
  try { const l = (JSON.parse(localStorage.getItem(`tudons-pasos-${ev.nube}`) ?? 'null')?.pasos ?? []) as Paso[]; return l.length && diaEn(l[0].t, ev.zona) === ev.fecha ? l : []; } catch { return []; }
}
const diaEn = (ms: number, zona: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));

/** Busca entre las salidas del día del evento la que mejor sigue su recorrido. */
export async function buscar(ev: Evento): Promise<Hecho | null> {
  const todas = await leerSalidas(), objetivo = ev.objetivoMin ? ev.objetivoMin * 60 : null; let mejor: { x: Realizado; s: Salida } | null = null;
  for (const s of todas) {
    if (!s.ejemplo !== !ev.ejemplo || !s.trazo || diaEn(s.inicio * 1000, ev.zona) !== ev.fecha) continue;
    const x = compararConEvento(ev.recorrido, ev.puntos, objetivo, aUtc(ev.fecha, ev.salida, ev.zona), ev.salida, cuentaDesde(ev), s.inicio, await leerSeries(s));
    if (x && (!mejor || x.hastaKm > mejor.x.hastaKm)) mejor = { x, s };
  }
  if (!mejor) return null;
  const yo = await leerCiclista(), d = deducir(todas, ev.ejemplo), ftp = (!ev.ejemplo && yo.ftp) || d.aparato.ftp || d.ftp, { x } = mejor;
  return { ...mejor, carga: ftp && !Number.isNaN(x.wNorm) ? carga(x.wNorm, ftp, x.total - x.parado).carga : null, peso: ev.ejemplo ? null : yo.peso };
}
/** Eventos de hoy que ya se han corrido: hay una salida que sigue su recorrido o el iPhone marcó la meta. */
export async function hechosHoy(evs: Evento[]): Promise<Set<string>> {
  const hoy = hoyIso(), r = new Set<string>(); for (const e of evs) if (e.fecha === hoy && (pasosDelDirecto(e).some((p) => p.ids.includes(META)) || (await buscar(e).catch(() => null)))) r.add(e.id); return r;
}
/** undefined mientras se busca. Se rehace al llegar una salida nueva o al cambiar el evento. */
export function useHecho(ev: Evento) {
  const [h, setH] = useState<Hecho | null | undefined>();
  useEffect(() => { if (ev.fecha > hoyIso()) { setH(null); return; } let vivo = true; const f = () => { buscar(ev).then((x) => vivo && setH(x), () => vivo && setH(null)); }; f(); const baja = alLlegar(f); return () => { vivo = false; baja(); }; }, [ev]);
  return h;
}
