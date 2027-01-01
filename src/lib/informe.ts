import type { PuertoSubido } from '@tudons/core';
import type { Carga } from './forma';
import { curva } from './forma42';
import { diaLocal } from './formato';
import { HABITUAL, type IndiceDia, type Parte, PARTES } from './indiceTudons';
import type { Salida } from './salidas';
import { resumenTension, type ResumenTension, type Toma } from './tension';
import { diasOrdenados, type DatosWhoop } from './whoop';
/**
 * El informe de un periodo: lo que ha hecho en bici, sus hazañas y cómo ha estado su Índice. De 2026, el año entero; desde 2027, cada mes, cada trimestre al cerrarse y el año al acabar.
 * Ids: `2026`, `2027-T1`, `2027-01`. Todo sale de sus datos; donde falta historial, se dice desde cuándo lo hay.
 */
export const PRIMERO = 2026;
export type TipoP = 'anio' | 'trimestre' | 'mes';
export interface Periodo { id: string; tipo: TipoP; /** Primer y último día, los dos incluidos. */ a: string; b: string; curso: boolean }
const num = (d: string) => Math.round(Date.parse(`${d}T00:00Z`) / 864e5), iso = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10), dos = (n: number) => String(n).padStart(2, '0');
const fin = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10), suma = <X,>(l: X[], f: (x: X) => number) => l.reduce((q, x) => q + f(x), 0), media = (l: number[]) => (l.length ? suma(l, (x) => x) / l.length : null);
export function periodo(id: string, hoy: string): Periodo | null {
  const r = /^(\d{4})(?:-(?:T([1-4])|(0[1-9]|1[0-2])))?$/.exec(id); if (!r) return null; const y = Number(r[1]), t = Number(r[2] ?? 0), m = Number(r[3] ?? 0); if (y < PRIMERO) return null;
  const [tipo, a, b]: [TipoP, string, string] = m ? ['mes', `${y}-${dos(m)}-01`, fin(y, m)] : t ? ['trimestre', `${y}-${dos(t * 3 - 2)}-01`, fin(y, t * 3)] : ['anio', `${y}-01-01`, `${y}-12-31`]; return a > hoy ? null : { id, tipo, a, b, curso: b >= hoy };
}
/** Del más nuevo al más antiguo. El mes en marcha sale desde su día 2; el trimestre y el año, solo cuando acaban. */
export function periodos(hoy: string): Periodo[] {
  const l: Periodo[] = [], Y = Number(hoy.slice(0, 4)); for (let y = PRIMERO; y <= Y; y++) { const ids = [`${y}`]; if (y > PRIMERO) { for (let t = 1; t <= 4; t++) ids.push(`${y}-T${t}`); for (let m = 1; m <= 12; m++) ids.push(`${y}-${dos(m)}`); } for (const id of ids) { const p = periodo(id, hoy); if (p && (!p.curso || (p.tipo === 'mes' && hoy > p.a))) l.push(p); } }
  const peso = { anio: 2, trimestre: 1, mes: 0 }; return l.sort((p, q) => (p.b < q.b ? 1 : p.b > q.b ? -1 : peso[q.tipo] - peso[p.tipo]));
}
/** El que se enseña en la portada: el último cerrado, y si acaban varios a la vez, el más largo. */
export const destacado = (hoy: string): Periodo | null => periodos(hoy).find((p) => !p.curso) ?? null;
/** El mismo tamaño, justo antes. */
export function anterior(p: Periodo): { a: string; b: string } { const y = Number(p.a.slice(0, 4)), m = Number(p.a.slice(5, 7)), k = p.tipo === 'mes' ? 1 : p.tipo === 'trimestre' ? 3 : 12, d = new Date(Date.UTC(y, m - 1 - k, 1)).toISOString().slice(0, 10); return { a: d, b: iso(num(p.a) - 1) }; }

export type ClaveH = 'larga' | 'alta' | 'puerto' | 'rapida' | 'w20' | 'w5' | 'racha' | 'semana' | 'mes' | 'madruga' | 'fiel';
export interface Hazana { k: ClaveH; v: number; /** Segundo dato: desnivel, km, veces… */ x?: number; y?: number; dia?: string; s?: { id: string; nombre: string }; /** Lo mejor de todo lo que hay guardado, no solo del periodo. */ record?: boolean }
export interface Totales { n: number; km: number; m: number; seg: number; dias: number }
export interface Informe {
  p: Periodo; /** Hasta qué día hay datos: hoy, si sigue en marcha. */ b: string; total: Totales; antes: Totales | null; barras: { a: string; km: number; m: number }[]; hazanas: Hazana[]; puertos: { n: number; fuertes: number } | null;
  /** El día de la semana en que más sale (0, domingo) y qué parte de las salidas son. */ dia: { d: number; pc: number } | null; forma: { ini: number; fin: number; max: number; dia: string } | null;
  indice: { n: number; desde: string; media: number; partes: Partial<Record<Parte, number>>; mejor: IndiceDia; peor: IndiceDia; sobre: number; antes: number | null; dias: { dia: string; v: number }[] } | null;
  cuerpo: { noches: number; desde: string; sueno: number | null; larga: { dia: string; v: number } | null; verdes: number; conRec: number; racha: number; pasos: number; vfc: { dia: string; v: number } | null } | null;
  tension: ResumenTension | null;
  /** Recuperación media la mañana después de un día con bici y de uno sin ella. */ efecto: { con: number; sin: number } | null;
}
const real = (l: Salida[]) => l.filter((s) => !s.ejemplo), dia = (s: Salida) => diaLocal(s.inicio);
export function totales(ss: Salida[], a: string, b: string): Totales { const l = ss.filter((s) => dia(s) >= a && dia(s) <= b); return { n: l.length, km: suma(l, (s) => s.resumen.distanciaKm || 0), m: suma(l, (s) => s.resumen.desnivel ?? 0), seg: suma(l, (s) => s.resumen.marcha || 0), dias: new Set(l.map(dia)).size }; }
/** Días seguidos, contando solo los que cumplen. */
export function racha(l: string[]): { n: number; fin: string } | null { const u = [...new Set(l)].sort(); let m = 0, z = '', k = 0; u.forEach((d, i) => { k = i && num(d) - num(u[i - 1]) === 1 ? k + 1 : 1; if (k > m) { m = k; z = d; } }); return m ? { n: m, fin: z } : null; }
const cerca = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * 111.3, (a[1] - b[1]) * 111.3 * Math.cos((a[0] * Math.PI) / 180)) < 0.3;
/** El puerto que más veces ha subido: empieza y acaba en el mismo sitio, a menos de 300 m. */
export function fiel(l: { s: Salida; q: PuertoSubido }[]): { n: number; q: PuertoSubido; s: Salida } | null {
  const g: { q: PuertoSubido; s: Salida; n: number }[] = []; for (const x of l) { if (!x.q.ini || !x.q.fin) continue; const y = g.find((k) => cerca(k.q.ini, x.q.ini) && cerca(k.q.fin, x.q.fin)); if (!y) g.push({ ...x, n: 1 }); else { y.n++; if (x.q.seg < y.q.seg) { y.q = x.q; y.s = x.s; } } }
  const m = g.sort((a, b) => b.n - a.n)[0]; return m && m.n >= 3 ? m : null;
}
const lunes = (d: string) => { const n = num(d); return iso(n - ((new Date(n * 864e5).getUTCDay() + 6) % 7)); };

export function informe({ p, ss: todas, cs, w, idx, hoy, tension: tt = [] }: { tension?: Toma[]; p: Periodo; ss: Salida[]; cs: Carga[]; w: DatosWhoop | null | undefined; /** El Índice, día a día, al menos desde el periodo anterior. */ idx: IndiceDia[]; hoy: string }): Informe | null {
  const ss = real(todas), b = p.b < hoy ? p.b : hoy, en = (d: string) => d >= p.a && d <= b, l = ss.filter((s) => en(dia(s))), ante = anterior(p), total = totales(ss, p.a, b), ta = totales(ss, ante.a, ante.b);
  const hazanas: Hazana[] = [], de = (s: Salida) => ({ dia: dia(s), s: { id: s.id, nombre: s.nombre } }), previas = ss.filter((s) => dia(s) <= b), mejor = (k: ClaveH, f: (s: Salida) => number | null | undefined, min: number, x?: (s: Salida) => number, vale: (s: Salida) => boolean = () => true) => { const v = (s: Salida) => (vale(s) ? f(s) ?? 0 : 0), m = l.reduce<Salida | null>((q, s) => (v(s) > (q ? v(q) : 0) ? s : q), null); if (m && v(m) >= min) hazanas.push({ k, v: v(m), ...(x ? { x: x(m) } : {}), ...de(m), ...(previas.length > l.length && previas.every((s) => v(s) <= v(m)) ? { record: true } : {}) }); };
  mejor('larga', (s) => s.resumen.distanciaKm, 20, (s) => s.resumen.marcha); mejor('alta', (s) => s.resumen.desnivel, 200, (s) => s.resumen.distanciaKm);
  const pu = l.flatMap((s) => (s.resumen.puertos ?? []).map((q) => ({ s, q }))), pm = pu.reduce<(typeof pu)[number] | null>((q, x) => (!q || x.q.desnivel > q.q.desnivel ? x : q), null); if (pm && pm.q.desnivel >= 100) hazanas.push({ k: 'puerto', v: pm.q.desnivel, x: pm.q.longitudKm, y: pm.q.pendienteMedia, ...de(pm.s) });
  const fi = fiel(pu); if (fi) hazanas.push({ k: 'fiel', v: fi.n, x: fi.q.longitudKm, y: fi.q.seg, ...de(fi.s) });
  mejor('w20', (s) => s.resumen.mejores?.[1200], 50); mejor('w5', (s) => s.resumen.mejores?.[300], 50); mejor('rapida', (s) => s.resumen.velMedia, 10, (s) => s.resumen.distanciaKm, (s) => s.resumen.distanciaKm >= 30 && !!s.trazo);
  const ra = racha(l.map(dia)); if (ra && ra.n >= 3) hazanas.push({ k: 'racha', v: ra.n, dia: ra.fin });
  const junta = (f: (d: string) => string) => { const m = new Map<string, { km: number; m: number }>(); for (const s of l) { const k = f(dia(s)), x = m.get(k) ?? { km: 0, m: 0 }; x.km += s.resumen.distanciaKm || 0; x.m += s.resumen.desnivel ?? 0; m.set(k, x); } return m; }, tope = (m: Map<string, { km: number; m: number }>) => [...m].sort((x, y) => y[1].km - x[1].km)[0];
  const se = tope(junta(lunes)); if (se && total.n > 3) hazanas.push({ k: 'semana', v: se[1].km, x: se[1].m, dia: se[0] }); if (p.tipo !== 'mes') { const me = tope(junta((d) => d.slice(0, 7))); if (me) hazanas.push({ k: 'mes', v: me[1].km, x: me[1].m, dia: `${me[0]}-01` }); }
  const min = (s: Salida) => { const d = new Date(s.inicio * 1000); return d.getHours() * 60 + d.getMinutes(); }, ma = l.filter((s) => min(s) >= 240).sort((x, y) => min(x) - min(y))[0]; if (ma && min(ma) < 540) hazanas.push({ k: 'madruga', v: min(ma), ...de(ma) });
  const paso = p.tipo === 'anio' ? (d: string) => d.slice(0, 7) + '-01' : p.tipo === 'trimestre' ? lunes : (d: string) => d, porPaso = junta(paso), claves: string[] = []; for (let n = num(p.a); n <= num(p.b); n++) { const k = paso(iso(n)); if (claves[claves.length - 1] !== k) claves.push(k); }
  const sem = Array(7).fill(0) as number[]; l.forEach((s) => sem[new Date(`${dia(s)}T12:00Z`).getUTCDay()]++); const d0 = sem.indexOf(Math.max(...sem));
  const fo = curva(cs, hoy).filter((x) => en(x.dia)), fm = fo.reduce<(typeof fo)[number] | null>((q, x) => (!q || x.forma > q.forma ? x : q), null);
  const ix = idx.filter((x) => en(x.dia)), ia = idx.filter((x) => x.dia >= ante.a && x.dia <= ante.b), or = [...ix].sort((x, y) => x.v - y.v), partes: Partial<Record<Parte, number>> = {}; for (const k of PARTES) { const v = media(ix.flatMap((x) => (x.partes[k] ? [x.partes[k]!.v] : []))); if (v !== null) partes[k] = Math.round(v); }
  const nd = (d: { s?: { fin?: number }; c?: { ini?: number } }) => diaLocal((d.s?.fin ?? d.c!.ini!) / 1000), wd = (w ? diasOrdenados(w) : []).map((d) => ({ d, dia: nd(d) })).filter((x) => en(x.dia) && (x.d.s?.dur || x.d.r?.p)).reverse(), may = (f: (x: (typeof wd)[number]['d']) => number | undefined) => wd.reduce<{ dia: string; v: number } | null>((q, x) => { const v = f(x.d); return v && v > (q?.v ?? 0) ? { dia: x.dia, v } : q; }, null), rec = wd.filter((x) => x.d.r?.p), verde = rec.filter((x) => x.d.r!.p! >= 67);
  const bici = new Set(ss.map(dia)), tras = (si: boolean) => rec.filter((x) => bici.has(iso(num(x.dia) - 1)) === si).map((x) => x.d.r!.p!), con = tras(true), sin = tras(false);
  const tension = resumenTension(tt, p.a, b); if (!total.n && !ix.length && !wd.length && !tension) return null;
  return {
    tension, p, b, total, antes: ta.n >= 3 && !p.curso ? ta : null, barras: claves.map((a) => ({ a, km: porPaso.get(a)?.km ?? 0, m: porPaso.get(a)?.m ?? 0 })), hazanas, puertos: pu.length ? { n: pu.length, fuertes: pu.filter((x) => x.q.pendienteMedia >= 7).length } : null, dia: l.length >= 8 ? { d: d0, pc: Math.round((sem[d0] / l.length) * 100) } : null,
    forma: fm && fo.length >= 7 ? { ini: fo[0].forma, fin: fo[fo.length - 1].forma, max: fm.forma, dia: fm.dia } : null,
    indice: ix.length >= 3 ? { n: ix.length, desde: ix[0].dia, media: Math.round(media(ix.map((x) => x.v))!), partes, mejor: or[or.length - 1], peor: or[0], sobre: ix.filter((x) => x.v >= HABITUAL).length, antes: ia.length >= 10 ? Math.round(media(ia.map((x) => x.v))!) : null, dias: ix.map((x) => ({ dia: x.dia, v: x.v })) } : null,
    cuerpo: wd.length >= 3 ? { noches: wd.length, desde: wd[0].dia, sueno: media(wd.flatMap((x) => (x.d.s?.dur ? [x.d.s.dur] : []))), larga: may((d) => d.s?.dur), verdes: verde.length, conRec: rec.length, racha: racha(verde.map((x) => x.dia))?.n ?? 0, pasos: suma(wd, (x) => x.d.c?.pas ?? 0), vfc: may((d) => d.r?.vfc) } : null,
    efecto: con.length >= 6 && sin.length >= 6 ? { con: media(con)!, sin: media(sin)! } : null,
  };
}
/** El título sale de los datos: cuestas, kilómetros o constancia. */
export function lema(i: Informe): 'cuestas' | 'mas' | 'constancia' | 'normal' { const { km, m, dias } = i.total, n = num(i.b) - num(i.p.a) + 1; return km > 0 && m / km >= 17 ? 'cuestas' : i.antes && km > i.antes.km * 1.1 ? 'mas' : dias / n >= 0.6 ? 'constancia' : 'normal'; }
