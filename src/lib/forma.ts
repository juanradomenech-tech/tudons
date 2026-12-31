import { carga } from '@tudons/core';
import { fasesDe, type Fases } from './mesDatos';
import type { Nota, Salida } from './salidas';
import { diaLocal } from './formato';
import { diaDe, diasOrdenados, entrenoDe, type DatosWhoop, type DiaWhoop } from './whoop';
/** Cruza la carga de las salidas con la recuperación y el sueño. Todo se compara con lo normal de esta persona, no con otras. */
const DIA = 864e5;
export interface Carga { t: number; v: number; estimada: boolean; /** Estimada con el pulso, no solo con la duración. */ pulso?: boolean; nota?: Nota }
const media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
const mediana = (l: number[]) => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

/** Margen de lo normal sin que pesen las noches raras: una mala cena no ensancha el margen de todo el mes. */
const margen = (l: number[]) => { const m = mediana(l); return 1.4826 * mediana(l.map((x) => Math.abs(x - m))); };

const pulsoDe = (s: Salida, w: DatosWhoop | null | undefined) => (s.resumen.fcMedia > 0 ? s.resumen.fcMedia : entrenoDe(w, s)?.med ?? null);
/**
 * Puntos de carga de cada salida. Sin vatios se estima: por la duración, con la carga por hora habitual de quien pedalea, y si hay pulso,
 * por la duración y los latidos por encima del reposo. Cuánto vale cada latido se aprende de sus salidas con vatios y pulso (hacen falta 5).
 */
export function cargas(ss: Salida[], ftp: number | null, w?: DatosWhoop | null): Carga[] {
  if (!ftp) return []; const l = ss.filter((s) => !s.ejemplo && s.resumen.marcha > 0), con = l.filter((s) => !Number.isNaN(s.resumen.wNorm)); if (con.length < 5) return [];
  const h = (s: Salida) => s.resumen.marcha / 3600, de = (s: Salida) => carga(s.resumen.wNorm, ftp, s.resumen.marcha).carga, hora = mediana(con.map((s) => de(s) / h(s)));
  const reps = Object.values(w?.dias ?? {}).flatMap((d) => (d.r?.rep ? [d.r.rep] : [])), rep = reps.length ? mediana(reps) : 60, sin = l.length > con.length;
  const pares = sin ? con.flatMap((s) => { const p = pulsoDe(s, w); return p && p > rep + 20 ? [de(s) / (h(s) * (p - rep))] : []; }) : [], vale = pares.length >= 5 ? mediana(pares) : null;
  return l.map((s) => ({ ...una(s), ...(s.nota ? { nota: s.nota } : {}) })); function una(s: Salida): Carga { const est = Number.isNaN(s.resumen.wNorm); if (!est) return { t: s.inicio * 1000, v: de(s), estimada: false }; const d = hora * h(s), p = vale === null ? null : pulsoDe(s, w); return p && p > rep + 20 ? { t: s.inicio * 1000, v: lim(vale! * h(s) * (p - rep), 0.6 * d, 1.6 * d), estimada: true, pulso: true } : { t: s.inicio * 1000, v: d, estimada: true }; }
}
const lim = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** Días seguidos con carga hasta hoy, o hasta ayer si hoy aún no se ha salido. Un paseo corto cuenta como descanso. */
export function racha(cs: Carga[], hoy: string, minimo = 20): number {
  const m = new Map<string, number>(); for (const c of cs) { const d = diaLocal(c.t / 1000); m.set(d, (m.get(d) ?? 0) + c.v); }
  const dia = (n: number) => new Date(Date.parse(`${hoy}T00:00Z`) - n * DIA).toISOString().slice(0, 10), sale = (n: number) => (m.get(dia(n)) ?? 0) >= minimo; let n = sale(0) ? 0 : 1, r = 0; while (sale(n)) { r++; n++; } return r;
}
/** A partir de aquí se avisa y el plan mete un descanso. */
export const SEGUIDOS = 6;
/** Vatios por latido de cada salida de más de 40 minutos: si sube, el mismo pulso mueve más vatios. */
export const latidos = (ss: Salida[], w: DatosWhoop | null | undefined) => ss.filter((s) => !s.ejemplo && s.resumen.marcha >= 2400 && s.resumen.wNorm > 0).flatMap((s) => { const p = pulsoDe(s, w); return p && p > 80 ? [{ t: s.inicio * 1000, v: s.resumen.wNorm / p }] : []; }).sort((a, b) => a.t - b.t);
/** Si costó más o menos de lo habitual para su carga: esfuerzo por hora entre puntos, frente a lo normal en sus otras salidas con nota (mínimo 8). */
export function costo(ss: Salida[], cs: Carga[], id: string): 'mas' | 'menos' | 'igual' | null {
  const v = new Map(cs.map((c) => [c.t, c.v])), r = ss.flatMap((s) => { const c = v.get(s.inicio * 1000); return s.nota?.e && c && s.resumen.marcha >= 1800 ? [{ id: s.id, x: (s.nota.e * s.resumen.marcha) / 3600 / c }] : []; }), yo = r.find((q) => q.id === id), o = r.filter((q) => q.id !== id); if (!yo || o.length < 8) return null;
  const k = yo.x / mediana(o.map((q) => q.x)); return k > 1.25 ? 'mas' : k < 0.8 ? 'menos' : 'igual';
}
/** Las últimas 5 salidas frente a las 5 anteriores, en tanto por ciento. */
export function cambioLatidos(l: { v: number }[]) { if (l.length < 10) return null; const v = l.map((x) => x.v), a = mediana(v.slice(-5)), b = mediana(v.slice(-10, -5)); return { ahora: a, antes: b, dif: Math.round((a / b - 1) * 100) }; }
export type Clave = 'rec' | 'vfc' | 'rep' | 'sueno' | 'carga' | 'fresc' | 'racha' | 'deuda' | 'piernas' | 'suave';
export interface Senal { k: Clave; mal: boolean; ahora: number; normal: number | null; /** deuda: minutos de sueño que arrastra, según WHOOP. */ debe?: number; /** suave: además lleva carga acumulada. */ acum?: boolean }
/** A partir de aquí WHOOP llama importante a la deuda de sueño. */
const DEBE = 90;
const DE_BICI: Clave[] = ['carga', 'fresc', 'racha'];
export type Nivel = 'afloja' | 'calma' | 'normal' | 'aprieta';
export interface Forma { nivel: Nivel; senales: Senal[] }

/**
 * El cuerpo amanece peor después de un día suave: la bici de ayer no lo explica. Pide las dos cosas claras, porque una noche floja la tiene cualquiera:
 * recuperación 15 puntos por debajo de lo suyo y, además, el pulso en reposo o la variabilidad fuera de su margen; y ayer, menos esfuerzo que en un día medio y casi sin carga en bici.
 */
export function trasSuave(l: DiaWhoop[], cs: Carga[], ahora: number): { p: number; normal: number } | null {
  const h = l[0], ay = l[1]; if (!h?.r?.p || !h.s?.fin || ahora - h.s.fin > 1.5 * DIA || !ay?.c?.ini || ay.c.esf === undefined || (h.c?.ini ?? h.s.fin) - ay.c.ini > 1.6 * DIA) return null;
  const x = l.slice(1, 31), de = (f: (d: DiaWhoop) => number | undefined) => x.map(f).filter((q): q is number => typeof q === 'number' && q > 0), p = de((d) => d.r?.p), e = de((d) => d.c?.esf), rep = de((d) => d.r?.rep), vfc = de((d) => d.r?.vfc).map(Math.log); if (p.length < 10 || e.length < 10) return null;
  const normal = mediana(p), pulso = rep.length >= 10 && !!h.r.rep && h.r.rep - mediana(rep) > Math.max(2, margen(rep)), var_ = vfc.length >= 10 && !!h.r.vfc && mediana(vfc) - Math.log(h.r.vfc) > Math.max(0.1, margen(vfc));
  const bici = cs.filter((c) => c.t >= ay.c!.ini! && c.t < h.s!.fin!).reduce((q, c) => q + c.v, 0);
  return h.r.p <= normal - 15 && (pulso || var_) && ay.c.esf <= 0.8 * mediana(e) && bici < 30 ? { p: h.r.p, normal } : null;
}

/**
 * Señales de los últimos 7 días frente a los 30 anteriores. Se separan de lo normal si pasan de tres cuartos de su margen,
 * medido con la mediana para que no lo muevan las noches raras. Sin datos suficientes, la señal no aparece.
 */
export function forma(cs: Carga[], w: DatosWhoop | null | undefined, ahora: number, frescura: number | null = null): Forma | null {
  const l = w ? diasOrdenados(w) : [], t = (d: DiaWhoop) => d.s?.fin ?? d.c!.ini!, entre = (a: number, b: number, f: (d: DiaWhoop) => number | undefined) => l.filter((d) => t(d) > ahora - a * DIA && t(d) <= ahora - b * DIA).map(f).filter((x): x is number => typeof x === 'number');
  const s: Senal[] = [], ult = l.find((d) => d.r?.p !== undefined);
  if (ult && ahora - t(ult) < 1.5 * DIA) s.push({ k: 'rec', mal: ult.r!.p! < 34, ahora: ult.r!.p!, normal: null });
  const compara = (k: Clave, f: (d: DiaWhoop) => number | undefined, peor: 1 | -1, suelo: number, log = false) => { const g = log ? Math.log : (x: number) => x, a = entre(7, 0, f), b = entre(37, 7, f); if (a.length < 4 || b.length < 10) return; const dif = (mediana(a.map(g)) - mediana(b.map(g))) * peor; s.push({ k, mal: dif > Math.max(suelo, 0.75 * margen(b.map(g))), ahora: mediana(a), normal: mediana(b) }); };
  compara('vfc', (d) => (d.r?.vfc ? d.r.vfc : undefined), -1, 0.05, true); compara('rep', (d) => d.r?.rep, 1, 1);
  const a = entre(7, 0, (d) => d.s?.dur), b = entre(37, 7, (d) => d.s?.dur); if (a.length >= 4 && b.length >= 10) s.push({ k: 'sueno', mal: media(a) < media(b) - 45 || media(a) < 360, ahora: media(a), normal: media(b) });
  const suma = (x: number, y: number) => cs.filter((c) => c.t > ahora - x * DIA && c.t <= ahora - y * DIA).reduce((q, c) => q + c.v, 0), antes = suma(35, 7) / 4;
  if (cs.some((c) => c.t < ahora - 28 * DIA) && antes > 0) s.push({ k: 'carga', mal: suma(7, 0) > 1.3 * antes, ahora: suma(7, 0), normal: antes });
  if (!s.some((x) => x.k !== 'carga')) return null; // sin datos del cuerpo no se aconseja nada
  if (frescura !== null) s.push({ k: 'fresc', mal: frescura < -20, ahora: frescura, normal: null });
  const seguidos = racha(cs, diaLocal(ahora / 1000)); if (seguidos >= SEGUIDOS) s.push({ k: 'racha', mal: true, ahora: seguidos, normal: null });
  const malas = cs.filter((c) => c.t > ahora - 4 * DIA && c.t <= ahora && c.nota?.p === 'mal').length; if (malas >= 2) s.push({ k: 'piernas', mal: true, ahora: malas, normal: null });
  // El sueño que falta es informativo: suele faltar siempre, así que no recorta el plan, pero tampoco se anima a apretar.
  const nec = entre(7, 0, (d) => d.s?.nec), sabe = a.length >= 4 && nec.length >= 4, falta = sabe && media(a) < 0.8 * media(nec), debe = l[0] && ahora - t(l[0]) < 1.5 * DIA ? l[0].s?.deu : undefined; if (falta || (sabe && (debe ?? 0) >= DEBE)) { const k = s.findIndex((x) => x.k === 'sueno' && !x.mal); if (k >= 0) s.splice(k, 1); s.push({ k: 'deuda', mal: true, ahora: media(a), normal: media(nec), ...(debe && debe >= 15 ? { debe } : {}) }); }
  const sv = trasSuave(l, cs, ahora); if (sv) s.push({ k: 'suave', mal: true, ahora: sv.p, normal: sv.normal, ...(frescura !== null && frescura < -10 ? { acum: true } : {}) });
  const mal = s.filter((x) => x.mal && x.k !== 'deuda' && x.k !== 'suave'), cuerpo = mal.filter((x) => !DE_BICI.includes(x.k)).length, roja = mal.some((x) => x.k === 'rec');
  const nivel: Nivel = roja || cuerpo >= 2 || (cuerpo >= 1 && mal.some((x) => DE_BICI.includes(x.k))) ? 'afloja' : mal.length || sv ? 'calma' : ult && s[0].k === 'rec' && s[0].ahora >= 67 && !falta && !(frescura !== null && frescura < -10) ? 'aprieta' : 'normal';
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
