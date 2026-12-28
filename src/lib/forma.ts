import { carga } from '@tudons/core';
import { fasesDe, type Fases } from './mesDatos';
import type { Salida } from './salidas';
import { diaDe, diasOrdenados, type DatosWhoop, type DiaWhoop } from './whoop';
/** Cruza la carga de las salidas con la recuperación y el sueño. Todo se compara con lo normal de esta persona, no con otras. */
const DIA = 864e5;
export interface Carga { t: number; v: number; estimada: boolean }
const media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const desv = (l: number[]) => { const m = media(l); return Math.sqrt(l.reduce((a, x) => a + (x - m) ** 2, 0) / (l.length - 1)); };
const mediana = (l: number[]) => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

/** Puntos de carga de cada salida. Sin vatios se estima con la carga por hora habitual de quien pedalea. */
export function cargas(ss: Salida[], ftp: number | null): Carga[] {
  if (!ftp) return []; const l = ss.filter((s) => !s.ejemplo && s.resumen.marcha > 0), con = l.filter((s) => !Number.isNaN(s.resumen.wNorm)); if (con.length < 5) return [];
  const de = (s: Salida) => carga(s.resumen.wNorm, ftp, s.resumen.marcha).carga, hora = mediana(con.map((s) => de(s) / (s.resumen.marcha / 3600)));
  return l.map((s) => { const est = Number.isNaN(s.resumen.wNorm); return { t: s.inicio * 1000, v: est ? hora * (s.resumen.marcha / 3600) : de(s), estimada: est }; });
}
export type Clave = 'rec' | 'vfc' | 'rep' | 'sueno' | 'carga' | 'fresc';
export interface Senal { k: Clave; mal: boolean; ahora: number; normal: number | null }
export type Nivel = 'afloja' | 'calma' | 'normal' | 'aprieta';
export interface Forma { nivel: Nivel; senales: Senal[] }

/**
 * Señales de los últimos 7 días frente a los 30 anteriores. Se separan de lo normal si pasan de media desviación típica,
 * el margen que se usa para la variabilidad del pulso. Sin datos suficientes, la señal no aparece.
 */
export function forma(cs: Carga[], w: DatosWhoop | null | undefined, ahora: number, frescura: number | null = null): Forma | null {
  const l = w ? diasOrdenados(w) : [], t = (d: DiaWhoop) => d.s?.fin ?? d.c!.ini!, entre = (a: number, b: number, f: (d: DiaWhoop) => number | undefined) => l.filter((d) => t(d) > ahora - a * DIA && t(d) <= ahora - b * DIA).map(f).filter((x): x is number => typeof x === 'number');
  const s: Senal[] = [], ult = l.find((d) => d.r?.p !== undefined);
  if (ult && ahora - t(ult) < 1.5 * DIA) s.push({ k: 'rec', mal: ult.r!.p! < 34, ahora: ult.r!.p!, normal: null });
  const compara = (k: Clave, f: (d: DiaWhoop) => number | undefined, peor: 1 | -1, log = false) => { const g = log ? Math.log : (x: number) => x, a = entre(7, 0, f), b = entre(37, 7, f); if (a.length < 4 || b.length < 10) return; const dif = (media(a.map(g)) - media(b.map(g))) * peor; s.push({ k, mal: dif > 0.5 * desv(b.map(g)) && dif > 0, ahora: media(a), normal: media(b) }); };
  compara('vfc', (d) => (d.r?.vfc ? d.r.vfc : undefined), -1, true); compara('rep', (d) => d.r?.rep, 1);
  const a = entre(7, 0, (d) => d.s?.dur), b = entre(37, 7, (d) => d.s?.dur); if (a.length >= 4 && b.length >= 10) s.push({ k: 'sueno', mal: media(a) < media(b) - 45 || media(a) < 360, ahora: media(a), normal: media(b) });
  const suma = (x: number, y: number) => cs.filter((c) => c.t > ahora - x * DIA && c.t <= ahora - y * DIA).reduce((q, c) => q + c.v, 0), antes = suma(35, 7) / 4;
  if (cs.some((c) => c.t < ahora - 28 * DIA) && antes > 0) s.push({ k: 'carga', mal: suma(7, 0) > 1.3 * antes, ahora: suma(7, 0), normal: antes });
  if (!s.some((x) => x.k !== 'carga')) return null; // sin datos del cuerpo no se aconseja nada
  if (frescura !== null) s.push({ k: 'fresc', mal: frescura < -20, ahora: frescura, normal: null });
  const mal = s.filter((x) => x.mal), cuerpo = mal.filter((x) => x.k !== 'carga' && x.k !== 'fresc').length, roja = mal.some((x) => x.k === 'rec');
  const nivel: Nivel = roja || cuerpo >= 2 || (cuerpo >= 1 && mal.some((x) => x.k === 'carga' || x.k === 'fresc')) ? 'afloja' : mal.length ? 'calma' : ult && s[0].k === 'rec' && s[0].ahora >= 67 && !(frescura !== null && frescura < -10) ? 'aprieta' : 'normal';
  return { nivel, senales: s };
}

export interface Semana { ini: number; carga: number; seg: number; rec: number | null; sueno: number | null; vfc: number | null; fin: number; /** Media de minutos por fase. */ fases: Fases | null }
const mediaFases = (l: (Fases | null)[]): Fases | null => { const v = l.filter((x): x is Fases => !!x); return v.length ? { des: media(v.map((x) => x.des)), rem: media(v.map((x) => x.rem)), lig: media(v.map((x) => x.lig)), prof: media(v.map((x) => x.prof)) } : null; };
/** Por semanas (de lunes a domingo) o por meses, del periodo más nuevo al más antiguo. */
export function periodos(cs: Carga[], ss: Salida[], w: DatosWhoop | null | undefined, modo: 'semana' | 'mes', n: number, ahora: number): Semana[] {
  const h = new Date(ahora), desde = (k: number) => (modo === 'mes' ? new Date(h.getFullYear(), h.getMonth() - k, 1) : new Date(h.getFullYear(), h.getMonth(), h.getDate() - ((h.getDay() + 6) % 7) - 7 * k)).getTime(), l = w ? diasOrdenados(w) : [];
  return Array.from({ length: n }, (_, k) => { const ini = desde(k), fin = desde(k - 1), q = l.filter((d) => { const x = d.s?.fin ?? d.c!.ini!; return x >= ini && x < fin; }), m = (f: (d: DiaWhoop) => number | undefined) => { const v = q.map(f).filter((x): x is number => typeof x === 'number'); return v.length ? media(v) : null; };
    return { ini, fin, carga: cs.filter((c) => c.t >= ini && c.t < fin).reduce((a, c) => a + c.v, 0), seg: ss.filter((s) => !s.ejemplo && s.inicio * 1000 >= ini && s.inicio * 1000 < fin).reduce((a, s) => a + s.resumen.marcha, 0), rec: m((d) => d.r?.p), sueno: m((d) => d.s?.dur), vfc: m((d) => d.r?.vfc), fases: mediaFases(q.map(fasesDe)) }; });
}
export const semanas = (cs: Carga[], ss: Salida[], w: DatosWhoop | null | undefined, n: number, ahora: number) => periodos(cs, ss, w, 'semana', n, ahora);
/** Recuperación a la mañana siguiente de los días duros (el tercio con más carga) y de los días sin bici. */
export function diaDespues(cs: Carga[], w: DatosWhoop | null | undefined): { duros: number; nd: number; libres: number; nl: number } | null {
  if (!w) return null; const l = diasOrdenados(w), de = new Map<DiaWhoop, number>(); for (const c of cs) { const d = diaDe(w, { inicio: c.t / 1000 }); if (d) de.set(d, (de.get(d) ?? 0) + c.v); }
  const pares = l.slice(1).map((d, i) => ({ v: de.get(d) ?? 0, p: l[i].r?.p, seguido: l[i].c!.ini! - d.c!.ini! < 1.6 * DIA })).filter((x): x is { v: number; p: number; seguido: boolean } => x.p !== undefined && x.seguido), con = pares.filter((x) => x.v > 0).sort((a, b) => b.v - a.v), duros = con.slice(0, Math.floor(con.length / 3)), libres = pares.filter((x) => x.v === 0);
  return duros.length >= 5 && libres.length >= 5 ? { duros: media(duros.map((x) => x.p)), nd: duros.length, libres: media(libres.map((x) => x.p)), nl: libres.length } : null;
}
