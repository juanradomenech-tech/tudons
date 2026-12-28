/** Fases de más despierto a más profundo: es también el orden de las filas del gráfico. */
export const FASES = ['des', 'rem', 'lig', 'prof'] as const;
export type Fase = (typeof FASES)[number];
export interface Tramo { ini: number; fin: number; fase: Fase }
export interface Muestra extends Tramo { fuente: string }
export interface Noche { ini: number; fin: number; fuente: string; tramos: Tramo[]; min: Record<Fase, number>; dormido: number }
const HORA = 3600_000;

/**
 * Agrupa los tramos sueltos de Apple Salud en noches, de la más reciente a la más antigua.
 * Reloj y WHOOP pueden escribir la misma noche: nunca se mezclan, se queda la fuente que la cuenta con más detalle.
 */
export function agruparNoches(l: Muestra[]): Noche[] {
  const fuentes = new Map<string, Muestra[]>(), todas: Noche[] = [];
  for (const m of l) if (m.fin > m.ini) fuentes.set(m.fuente, [...(fuentes.get(m.fuente) ?? []), m]);
  for (const [fuente, ms] of fuentes) {
    let act: Tramo[] = [];
    const cierra = () => {
      // Lo que se pasa despierto antes de dormirse o después de levantarse sí cuenta; una siesta corta, no.
      const min = { des: 0, rem: 0, lig: 0, prof: 0 }; for (const t of act) min[t.fase] += (t.fin - t.ini) / 60_000;
      const dormido = min.rem + min.lig + min.prof; if (dormido >= 120) todas.push({ ini: act[0].ini, fin: act[act.length - 1].fin, fuente, tramos: act, min, dormido }); act = [];
    };
    for (const m of ms.sort((a, b) => a.ini - b.ini || a.fin - b.fin)) {
      const u = act[act.length - 1]; if (u && m.ini - u.fin > 2 * HORA) cierra();
      const v = act[act.length - 1], ini = v ? Math.max(m.ini, v.fin) : m.ini; if (m.fin <= ini) continue;
      if (v && v.fase === m.fase && ini - v.fin < 1000) v.fin = m.fin; else act.push({ ini, fin: m.fin, fase: m.fase });
    }
    if (act.length) cierra();
  }
  const res: Noche[] = [];
  for (const n of todas.sort((a, b) => b.tramos.length - a.tramos.length)) if (!res.some((x) => n.ini < x.fin && x.ini < n.fin)) res.push(n);
  return res.sort((a, b) => b.fin - a.fin);
}
