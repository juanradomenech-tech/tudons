/** Fases de más despierto a más profundo: es también el orden de las filas del gráfico. */
export const FASES = ['des', 'rem', 'lig', 'prof'] as const;
export type Fase = (typeof FASES)[number];
export interface Tramo { ini: number; fin: number; fase: Fase }
/** `dor`: dormido, sin decir en qué fase. Así lo guardan algunas pulseras. */
export interface Muestra { ini: number; fin: number; fase: Fase | 'dor'; fuente: string }
export interface Noche { ini: number; fin: number; fuente: string; tramos: Tramo[]; min: Record<Fase, number>; dormido: number; /** Solo se sabe cuándo se durmió, no en qué fase. */ sinFases?: boolean }
const HORA = 3600_000;

/**
 * Agrupa los tramos sueltos de Apple Salud en noches, de la más reciente a la más antigua.
 * Reloj y WHOOP pueden escribir la misma noche: nunca se mezclan, se queda la fuente que la cuenta con más detalle.
 */
export function agruparNoches(l: Muestra[]): Noche[] {
  // Las noches con fases y sin ellas se montan por separado, aunque sean del mismo aparato: ganan las que tienen fases.
  const fuentes = new Map<string, { fuente: string; dor: boolean; ms: Muestra[] }>(), todas: Noche[] = [];
  for (const m of l) if (m.fin > m.ini) for (const dor of m.fase === 'des' ? [false, true] : [m.fase === 'dor']) { const k = `${dor}${m.fuente}`, g = fuentes.get(k) ?? { fuente: m.fuente, dor, ms: [] }; g.ms.push(m); fuentes.set(k, g); }
  for (const { fuente, dor, ms } of fuentes.values()) {
    let act: Omit<Muestra, 'fuente'>[] = [];
    const cierra = () => {
      // Lo que se pasa despierto antes de dormirse o después de levantarse sí cuenta; una siesta corta, no.
      const min = { des: 0, rem: 0, lig: 0, prof: 0, dor: 0 }; for (const t of act) min[t.fase] += (t.fin - t.ini) / 60_000;
      const { dor: sueltos, ...m4 } = min, dormido = min.rem + min.lig + min.prof + sueltos; if (dormido >= 120) todas.push({ ini: act[0].ini, fin: act[act.length - 1].fin, fuente, tramos: dor ? [] : (act as Tramo[]), min: m4, dormido, ...(dor ? { sinFases: true } : {}) }); act = [];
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

/** Una medida de Apple Salud, por aparato: [medianoche en ms, valor]. `apple`: iPhone y Apple Watch, que Salud ya junta sin contar dos veces. */
export interface SerieSalud { fuente: string; apple?: boolean; dias: [number, number][] }
/** De quién se enseña cada medida: de Apple si tiene datos de las dos últimas semanas; si no, del aparato con el dato más reciente. Nunca se mezclan. */
export function elegirSerie(l: SerieSalud[], ahora: number): SerieSalud | null {
  const v = l.map((s) => ({ ...s, dias: s.dias.filter(([, x]) => x > 0).sort((a, b) => a[0] - b[0]) })).filter((s) => s.dias.length), ult = (s: SerieSalud) => s.dias[s.dias.length - 1][0];
  return v.find((s) => s.apple && ahora - ult(s) < 15 * 864e5) ?? v.sort((a, b) => ult(b) - ult(a) || Number(!!b.apple) - Number(!!a.apple) || b.dias.length - a.dias.length)[0] ?? null;
}
