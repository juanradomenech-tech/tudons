import type { Carga, Nivel } from './forma';
import { diaLocal } from './formato';
/**
 * Plan de carga para llegar a un pico de forma en una fecha.
 *
 * Modelo de Banister (forma y fatiga) con los valores habituales: 42 y 7 días, y la fatiga pesando el doble por punto de carga.
 * Con las medias que ya usa Tudons, eso es `punta = forma − fatiga / 3`. Se construye hacia atrás desde la fecha:
 * bloques de tres semanas de carga y una de descarga, y al final una puesta a punto que baja el volumen a la mitad sin quitar
 * intensidad ni días (Bosquet 2007, Wang 2023). Entre los planes posibles se queda con el de punta más alta que respeta los topes.
 * Se recalcula cada día con lo hecho de verdad, así que saltarse un día no se «recupera» de golpe.
 */
export interface Pico { fecha: string; /** Evento al que apunta, si lo hay. */ evento?: string; /** Días de la semana sin bici (0, domingo). */ libres: number[]; /** Horas por semana como mucho; null, las de siempre. */ horas: number | null }
export type Tipo = 'descanso' | 'suave' | 'fondo' | 'largo' | 'calidad' | 'activa' | 'evento';
export type Fase = 'carga' | 'descarga' | 'afinar';
export interface DiaPlan { dia: string; faltan: number; fase: Fase; tipo: Tipo; carga: number; min: number; /** Al empezar el día. */ punta: number; forma: number; fatiga: number }
export interface Fijo { dia: string; carga: number }
export interface Plan { dias: DiaPlan[]; /** Al empezar el día elegido. */ llega: { punta: number; forma: number; fatiga: number }; /** Si se sigue con la carga de siempre. */ igual: number; hoy: number; /** La mejor punta de los últimos 12 meses. */ mejor: { v: number; dia: string } | null; afinar: number; subida: number; /** Carga por semana de las últimas seis. */ base: number; horas: number }
const DIA = 864e5, num = (d: string) => Math.round(Date.parse(`${d}T00:00Z`) / DIA), iso = (n: number) => new Date(n * DIA).toISOString().slice(0, 10), sem = (n: number) => new Date(n * DIA).getUTCDay();
export const punta = (forma: number, fatiga: number) => forma - fatiga / 3;
const MULT: Record<Tipo, number> = { descanso: 0, suave: 0.65, fondo: 1, largo: 1.5, calidad: 1.15, activa: 0.4, evento: 0 };
/** Carga por hora de cada tipo frente a la habitual de esta persona. En una semana de subir, la media sale a 1: así las horas del plan son las que de verdad harán falta. */
const RITMO: Record<Tipo, number> = { descanso: 1, suave: 0.75, fondo: 0.97, largo: 0.97, calidad: 1.2, activa: 0.9, evento: 1.05 };
export const cargaDia = (cs: Carga[]) => { const m = new Map<string, number>(); for (const c of cs) { const d = diaLocal(c.t / 1000); m.set(d, (m.get(d) ?? 0) + c.v); } return m; };
/** Punta de cada día pasado, al empezar el día. */
export function historia(cs: Carga[], hoy: string): { dia: string; punta: number; forma: number; fatiga: number; carga: number }[] {
  const m = cargaDia(cs); if (!m.size) return []; const r = [], a = num([...m.keys()].sort()[0]); let f = 0, g = 0;
  for (let k = a; k <= num(hoy); k++) { const c = m.get(iso(k)) ?? 0; r.push({ dia: iso(k), punta: punta(f, g), forma: f, fatiga: g, carga: c }); f += (c - f) / 42; g += (c - g) / 7; } return r.slice(42);
}
/** Cómo baja la carga en la puesta a punto: cada vez más despacio y con la mitad de volumen en total. */
export function bajada(n: number): number[] { let a = 0.5, b = 200; const l = (t: number) => Array.from({ length: n }, (_, i) => Math.exp(-(i + 1) / t)); for (let i = 0; i < 40; i++) { const m = (a + b) / 2, q = l(m); if (q.reduce((x, y) => x + y, 0) / n < 0.5) a = m; else b = m; } return l(b); }

/** Qué toca cada día de una semana. Los días fuertes, separados; después de uno fuerte, suave. `reparto`: cuánto suele rodar cada día de la semana. */
export function tipos(ds: number[], fase: Fase, libres: number[], reparto: number[], fijos: Set<number>): Tipo[] {
  const t: Tipo[] = ds.map((d) => (fijos.has(d) ? 'evento' : libres.includes(sem(d)) ? 'descanso' : 'suave')), pega = (i: number) => (j: number) => Math.abs(i - j) < 2, fuertes = ds.flatMap((_, i) => (t[i] === 'evento' ? [i] : []));
  // Ni el primer ni el último día de la semana son de calidad: así tampoco se juntan dos fuertes entre semanas.
  const pon = (tipo: Tipo, gana: (i: number) => number) => { const c = ds.map((_, i) => i).filter((i) => t[i] === 'suave' && !fuertes.some(pega(i)) && (tipo !== 'calidad' || ds.length < 7 || (i > 0 && i < ds.length - 1))); if (!c.length) return; const i = c.reduce((a, b) => (gana(b) > gana(a) + 1e-9 ? b : a)); t[i] = tipo; fuertes.push(i); };
  const suele = (i: number) => reparto[sem(ds[i])] + ([0, 6].includes(sem(ds[i])) ? 0.02 : 0), lejos = (i: number) => (fuertes.length ? Math.min(...fuertes.map((f) => Math.abs(f - i))) : 0) + reparto[sem(ds[i])];
  if (fase === 'carga') pon('largo', suele); for (let k = 0; k < (fase === 'descarga' ? 1 : 2); k++) pon('calidad', lejos);
  if (fase !== 'descarga') t.forEach((x, i) => { if (x === 'suave' && !fuertes.some((f) => f === i - 1)) t[i] = 'fondo'; }); return t;
}
interface Dato { cs: Carga[]; /** Horas en marcha de los últimos 90 días y su carga. */ porHora: number; /** Horas por semana de ahora. Sin límite elegido, el plan no pasa de un 15 % más. */ usual?: number; hoy: string; pico: Pico; fijos?: Fijo[] }
export function planear({ cs, porHora, usual: uh, hoy, pico, fijos = [] }: Dato): Plan | null {
  const h = historia(cs, hoy), z = num(hoy), D = num(pico.fecha) - z; if (h.length < 14 || D < 1 || D > 400 || !(porHora > 0)) return null;
  const m = cargaDia(cs), en = (a: number, b: number) => { let s = 0; for (let k = z - a; k < z - b; k++) s += m.get(iso(k)) ?? 0; return s; }, base = Math.max(en(42, 0) / 6, 60), ini = h[h.length - 1];
  // Ha habido un atracón o se llega fundido: la primera semana es un valle, antes de volver a subir.
  const valle = ini.forma - ini.fatiga < -20 || en(7, 0) > 1.3 * base, anio = [...m].filter(([d]) => num(d) > z - 365).map(([, v]) => v).filter((v) => v > 0).sort((a, b) => a - b), tope = Math.max(anio[Math.floor(anio.length * 0.95)] ?? 0, base / 4);
  const rep = Array(7).fill(0) as number[]; let rt = 0; for (let k = z - 84; k < z; k++) { const v = m.get(iso(k)) ?? 0; rep[sem(k)] += v; rt += v; } const reparto = rep.map((v) => 0.5 / 7 + (rt ? (0.5 * v) / rt : 0.5 / 7));
  const fx = new Map(fijos.filter((f) => num(f.dia) >= z && f.dia < pico.fecha).map((f) => [num(f.dia), f.carga])), hs = pico.horas ?? (uh ? uh * 1.15 : null);
  // La mejor media de cuatro semanas del último año: no se planea muy por encima de lo que este cuerpo ya ha hecho.
  let cuatro = 0; for (let k = z - 337; k <= z; k += 7) { let s = 0; for (let j = k - 28; j < k; j++) s += m.get(iso(j)) ?? 0; cuatro = Math.max(cuatro, s / 4); } const techo = Math.max(cuatro, base) * 1.25, sube: number[] = [0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.08];
  const haz = (T: number, g: number) => {
    const s = bajada(T), fin = z + D, dias: DiaPlan[] = [], B = D - T, sems = Math.max(0, Math.ceil(B / 7)), des = (w: number) => w % 4 === 3 || (valle && w === sems - 1), nivel: number[] = []; let L = base;
    for (let w = sems - 1; w >= 0; w--) { if (!des(w)) L = Math.min(L * (1 + g), Math.max(techo, base)); nivel[w] = des(w) ? L * 0.65 : L; }
    const de = (k: number): { d0: number; fase: Fase; w: number } => { const d = fin - k; if (d <= T) return { d0: fin - Math.min(T, Math.ceil(d / 7) * 7), fase: 'afinar', w: -1 }; const w = Math.floor((d - T - 1) / 7); return { d0: fin - T - (w + 1) * 7, fase: des(w) ? 'descarga' : 'carga', w }; };
    let f = ini.forma, a = ini.fatiga, peor = 0; const cache = new Map<number, { t: Tipo[]; c: number[] }>();
    for (let k = z; k < fin; k++) {
      const { d0, fase, w } = de(k), n = fase === 'afinar' ? Math.min(7, T - (fin - d0 - Math.min(T, fin - d0))) : 7; let b = cache.get(d0);
      if (!b) {
        const ds = Array.from({ length: fase === 'afinar' ? (d0 + 7 > fin ? fin - d0 : Math.min(7, fin - d0 - Math.floor((fin - d0 - 1) / 7) * 7)) : n }, (_, i) => d0 + i), t = tipos(ds, fase, pico.libres, reparto, new Set(fx.keys()));
        ds.forEach((d, i) => { if (t[i] === 'evento') return; if (fin - d === 1) t[i] = 'activa'; else if (fin - d === 2 && T >= 4) t[i] = 'descanso'; else if (valle && d - z < 3 && MULT[t[i]] > 0.65) t[i] = 'suave'; });
        const act = porHora * 0.35, pesos = ds.map((d, i) => (t[i] === 'activa' ? 0 : MULT[t[i]]) * (fase === 'afinar' ? s[T - (fin - d)] : 1)), sum = pesos.reduce((x, y) => x + y, 0), quiere = fase === 'afinar' ? L * (ds.reduce((q, d) => q + s[T - (fin - d)], 0) / 7) * (valle && B <= 0 ? 0.6 : 1) : nivel[w], fijo = ds.reduce((q, d) => q + (fx.get(d) ?? 0), 0), uni = sum ? Math.max(0, quiere - fijo) / sum : 0;
        let c = ds.map((d, i) => (t[i] === 'evento' ? fx.get(d)! : t[i] === 'activa' ? act : Math.min(tope, pesos[i] * uni))); const horas = c.reduce((q, v, i) => q + v / (porHora * RITMO[t[i]]), 0), lim = hs === null ? null : ((hs * ds.length) / 7) * (fase === 'afinar' && B > 0 ? ds.reduce((q, d) => q + s[T - (fin - d)], 0) / ds.length : 1); if (lim !== null && horas > lim) c = c.map((v, i) => (t[i] === 'evento' ? v : (v * lim) / horas));
        b = { t, c }; cache.set(d0, b);
      }
      const i = k - d0, tipo = b.t[i], c = b.c[i] < 8 && tipo !== 'evento' ? 0 : b.c[i], q: Tipo = c ? tipo : 'descanso';
      dias.push({ dia: iso(k), faltan: fin - k, fase, tipo: q, carga: Math.round(c), min: c ? Math.round((c / (porHora * RITMO[q])) * 12) * 5 : 0, punta: punta(f, a), forma: f, fatiga: a });
      const v = k === z ? Math.max(c, m.get(hoy) ?? 0) : c; if (f - a < peor && k - z > 7) peor = f - a; f += (v - f) / 42; a += (v - a) / 7;
    }
    let salto = 0; for (let i = 7; i < dias.length; i++) salto = Math.max(salto, dias[i].forma - dias[i - 7].forma); return { dias, llega: { punta: punta(f, a), forma: f, fatiga: a }, vale: peor >= -30 && salto <= 6, T, g };
  };
  const Ts = D >= 28 ? [10, 14] : D >= 18 ? [8, 10] : [Math.min(7, D)], todos = Ts.flatMap((T) => (D > T ? sube : [0]).map((g) => haz(T, g))), buenos = todos.filter((x) => x.vale), p = (buenos.length ? buenos : todos.filter((x) => !x.g)).reduce((x, y) => (y.llega.punta > x.llega.punta + 0.05 ? y : x));
  let f = ini.forma, a = ini.fatiga; const usual = en(28, 0) / 28; for (let k = 0; k < D; k++) { const v = k ? usual : Math.max(usual, m.get(hoy) ?? 0); f += (v - f) / 42; a += (v - a) / 7; }
  const mejor = h.filter((x) => num(x.dia) > z - 365).reduce<{ v: number; dia: string } | null>((q, x) => (!q || x.punta > q.v ? { v: x.punta, dia: x.dia } : q), null), carga7 = p.dias.filter((d) => d.fase === 'carga'), hh = carga7.length ? (carga7.reduce((q, d) => q + d.min, 0) / 60 / carga7.length) * 7 : (p.dias.reduce((q, d) => q + d.min, 0) / 60 / p.dias.length) * 7;
  return { dias: p.dias, llega: p.llega, igual: punta(f, a), hoy: ini.punta, mejor, afinar: p.T, subida: p.g, base, horas: hh };
}
export interface Hoy { tipo: Tipo; carga: number; min: number; /** Por qué cambia frente al plan. */ cambio: 'afloja' | 'calma' | null }
/** El cuerpo manda: con señales malas, hoy se recorta aunque el plan pida más. Mañana se vuelve a calcular. */
export function hoyToca(d: DiaPlan, nivel: Nivel | null): Hoy {
  const corta = (x: number, cambio: 'afloja' | 'calma'): Hoy => { const c = Math.round(d.carga * x), r = d.min ? d.carga / (d.min / 60) / RITMO[d.tipo] : 0; return { tipo: 'suave', carga: c, min: r ? Math.round((c / (r * RITMO.suave)) * 12) * 5 : 0, cambio }; };
  if (d.tipo === 'descanso' || d.tipo === 'evento') return { tipo: d.tipo, carga: d.carga, min: d.min, cambio: null };
  if (nivel === 'afloja') return corta(0.4, 'afloja'); if (nivel === 'calma' && (d.tipo === 'calidad' || d.tipo === 'largo' || d.tipo === 'fondo')) return corta(0.6, 'calma'); return { tipo: d.tipo, carga: d.carga, min: d.min, cambio: null };
}
/** Picos y valles de una serie: solo los que sobresalen de verdad. */
export function extremos(v: number[], min: number): { i: number; pico: boolean }[] {
  const r: { i: number; pico: boolean }[] = []; let hi = 0, lo = 0, dir = 0;
  v.forEach((x, i) => { if (x > v[hi]) hi = i; if (x < v[lo]) lo = i; if (dir >= 0 && v[hi] - x >= min) { r.push({ i: hi, pico: true }); dir = -1; lo = i; } else if (dir <= 0 && x - v[lo] >= min) { r.push({ i: lo, pico: false }); dir = 1; hi = i; } }); return r;
}
