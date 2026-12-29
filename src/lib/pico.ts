import { SEGUIDOS, type Carga, type Nivel } from './forma';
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
/** Cómo responde cada persona: días que duran la forma y la fatiga, y cuánto resta la fatiga. */
export interface Modelo { t1: number; t2: number; r: number }
export const NORMAL: Modelo = { t1: 42, t2: 7, r: 1 / 3 };
export interface Test { dia: string; w: number; id: string }
export type Tipo = 'test' | 'descanso' | 'suave' | 'fondo' | 'largo' | 'calidad' | 'activa' | 'evento';
export type Fase = 'carga' | 'descarga' | 'afinar';
export interface DiaPlan { dia: string; faltan: number; fase: Fase; tipo: Tipo; carga: number; min: number; /** Al empezar el día. */ punta: number; forma: number; fatiga: number; /** Descanso puesto porque se llevan estos días seguidos. */ racha?: number }
export interface Fijo { dia: string; carga: number }
export interface Plan { /** Lo que puede variar la llegada, en puntos: 8 de cada 10 veces dentro. */ margen: number; dias: DiaPlan[]; /** Al empezar el día elegido. */ llega: { punta: number; forma: number; fatiga: number }; /** Si se sigue con la carga de siempre. */ igual: number; hoy: number; /** La mejor punta de los últimos 12 meses. */ mejor: { v: number; dia: string } | null; afinar: number; subida: number; /** Carga por semana de las últimas seis. */ base: number; horas: number }
const DIA = 864e5, num = (d: string) => Math.round(Date.parse(`${d}T00:00Z`) / DIA), iso = (n: number) => new Date(n * DIA).toISOString().slice(0, 10), sem = (n: number) => new Date(n * DIA).getUTCDay();
export const punta = (forma: number, fatiga: number, r = NORMAL.r) => forma - fatiga * r;
const MULT: Record<Tipo, number> = { descanso: 0, suave: 0.65, fondo: 1, largo: 1.5, calidad: 1.15, activa: 0.4, evento: 0, test: 0 };
/** Carga por hora de cada tipo frente a la habitual de esta persona. En una semana de subir, la media sale a 1: así las horas del plan son las que de verdad harán falta. */
const RITMO: Record<Tipo, number> = { descanso: 1, suave: 0.75, fondo: 0.97, largo: 0.97, calidad: 1.2, activa: 0.9, evento: 1.05, test: 1.1 };
export const cargaDia = (cs: Carga[]) => { const m = new Map<string, number>(); for (const c of cs) { const d = diaLocal(c.t / 1000); m.set(d, (m.get(d) ?? 0) + c.v); } return m; };
/** Punta de cada día pasado, al empezar el día. */
export function historia(cs: Carga[], hoy: string, { t1, t2, r: q } = NORMAL): { dia: string; punta: number; forma: number; fatiga: number; carga: number }[] {
  const m = cargaDia(cs); if (!m.size) return []; const r = [], a = num([...m.keys()].sort()[0]); let f = 0, g = 0;
  for (let k = a; k <= num(hoy); k++) { const c = m.get(iso(k)) ?? 0; r.push({ dia: iso(k), punta: punta(f, g, q), forma: f, fatiga: g, carga: c }); f += (c - f) / t1; g += (c - g) / t2; } return r.slice(42);
}
/** Cómo baja la carga en la puesta a punto: cada vez más despacio y con la mitad de volumen en total. */
export function bajada(n: number): number[] { let a = 0.5, b = 200; const l = (t: number) => Array.from({ length: n }, (_, i) => Math.exp(-(i + 1) / t)); for (let i = 0; i < 40; i++) { const m = (a + b) / 2, q = l(m); if (q.reduce((x, y) => x + y, 0) / n < 0.5) a = m; else b = m; } return l(b); }

/** Qué toca cada día de una semana. Los días fuertes, separados; después de uno fuerte, suave. `reparto`: cuánto suele rodar cada día de la semana. */
export function tipos(ds: number[], fase: Fase, libres: number[], reparto: number[], fijos: Set<number>, tests: ReadonlySet<number> = new Set()): Tipo[] {
  const t: Tipo[] = ds.map((d) => (fijos.has(d) ? 'evento' : tests.has(d) ? 'test' : libres.includes(sem(d)) ? 'descanso' : 'suave')), pega = (i: number) => (j: number) => Math.abs(i - j) < 2, fuertes = ds.flatMap((_, i) => (t[i] === 'evento' || t[i] === 'test' ? [i] : [])), hayTest = t.includes('test') ? 1 : 0;
  // Ni el primer ni el último día de la semana son de calidad: así tampoco se juntan dos fuertes entre semanas.
  const pon = (tipo: Tipo, gana: (i: number) => number) => { const c = ds.map((_, i) => i).filter((i) => t[i] === 'suave' && !fuertes.some(pega(i)) && (tipo !== 'calidad' || ds.length < 7 || (i > 0 && i < ds.length - 1))); if (!c.length) return; const i = c.reduce((a, b) => (gana(b) > gana(a) + 1e-9 ? b : a)); t[i] = tipo; fuertes.push(i); };
  const suele = (i: number) => reparto[sem(ds[i])] + ([0, 6].includes(sem(ds[i])) ? 0.02 : 0), lejos = (i: number) => (fuertes.length ? Math.min(...fuertes.map((f) => Math.abs(f - i))) : 0) + reparto[sem(ds[i])];
  if (fase === 'carga') pon('largo', suele); for (let k = 0; k < (fase === 'descarga' ? 1 : 2) - hayTest; k++) pon('calidad', lejos);
  if (fase !== 'descarga') t.forEach((x, i) => { if (x === 'suave' && !fuertes.some((f) => f === i - 1)) t[i] = 'fondo'; }); return t;
}
interface Dato { cs: Carga[]; /** Horas en marcha de los últimos 90 días y su carga. */ porHora: number; /** Horas por semana de ahora. Sin límite elegido, el plan no pasa de un 15 % más. */ usual?: number; hoy: string; pico: Pico; fijos?: Fijo[]; modelo?: Modelo; /** Día del último test confirmado. */ ultimoTest?: string | null; /** Horas que durará el evento del pico, y la salida más larga de las últimas seis semanas. */ meta?: { horas: number; larga: number } | null }
export function planear({ cs, porHora, usual: uh, hoy, pico, fijos = [], modelo = NORMAL, ultimoTest = null, meta = null }: Dato): Plan | null {
  const { t1, t2, r: peso } = modelo, h = historia(cs, hoy, modelo), z = num(hoy), D = num(pico.fecha) - z; if (h.length < 14 || D < 1 || D > 400 || !(porHora > 0)) return null;
  const m = cargaDia(cs), en = (a: number, b: number) => { let s = 0; for (let k = z - a; k < z - b; k++) s += m.get(iso(k)) ?? 0; return s; }, base = Math.max(en(42, 0) / 6, 60), ini = h[h.length - 1];
  // Días seguidos sin descanso hasta ayer: con seis, el primero que no sea de evento se para.
  let seguidos = 0; while ((m.get(iso(z - 1 - seguidos)) ?? 0) >= 20) seguidos++;
  // Ha habido un atracón o se llega fundido: la primera semana es un valle, antes de volver a subir.
  const valle = ini.forma - ini.fatiga < -20 || en(7, 0) > 1.3 * base, anio = [...m].filter(([d]) => num(d) > z - 365).map(([, v]) => v).filter((v) => v > 0).sort((a, b) => a - b), tope = Math.max(anio[Math.floor(anio.length * 0.95)] ?? 0, base / 4);
  const rep = Array(7).fill(0) as number[]; let rt = 0; for (let k = z - 84; k < z; k++) { const v = m.get(iso(k)) ?? 0; rep[sem(k)] += v; rt += v; } const reparto = rep.map((v) => 0.5 / 7 + (rt ? (0.5 * v) / rt : 0.5 / 7));
  // Quien puede salir todos los días también descansa uno: el que menos suele rodar. Su carga se reparte entre los demás.
  const libres = pico.libres.length ? pico.libres : [[1, 2, 3, 4, 5, 6, 0].reduce((x, y) => (rep[y] < rep[x] ? y : x))];
  const fx = new Map(fijos.filter((f) => num(f.dia) >= z && f.dia < pico.fecha).map((f) => [num(f.dia), f.carga])), hs = pico.horas ?? (uh ? uh * 1.15 : null);
  // La mejor media de cuatro semanas del último año: no se planea muy por encima de lo que este cuerpo ya ha hecho.
  let cuatro = 0; for (let k = z - 337; k <= z; k += 7) { let s = 0; for (let j = k - 28; j < k; j++) s += m.get(iso(j)) ?? 0; cuatro = Math.max(cuatro, s / 4); } const techo = Math.max(cuatro, base) * 1.25, sube: number[] = [0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.08];
  const haz = (T: number, g: number) => {
    const s = bajada(T), fin = z + D, dias: DiaPlan[] = [], B = D - T, sems = Math.max(0, Math.ceil(B / 7)), des = (w: number) => w % 4 === 3 || (valle && w === sems - 1), nivel: number[] = []; let L = base;
    for (let w = sems - 1; w >= 0; w--) { if (!des(w)) L = Math.min(L * (1 + g), Math.max(techo, base)); nivel[w] = des(w) ? L * 0.65 : L; }
    const de = (k: number): { d0: number; fase: Fase; w: number } => { const d = fin - k; if (d <= T) return { d0: fin - Math.min(T, Math.ceil(d / 7) * 7), fase: 'afinar', w: -1 }; const w = Math.floor((d - T - 1) / 7); return { d0: fin - T - (w + 1) * 7, fase: des(w) ? 'descarga' : 'carga', w }; };
    // Un test cada cuatro semanas, al final del valle, que es cuando se está descansado. Si hace mucho del último, el primero no espera al valle.
    const tests = new Set<number>(), vale = (k: number) => k >= z && fin - k > T && !libres.includes(sem(k)) && ![k - 1, k, k + 1].some((x) => fx.has(x)), ult = ultimoTest ? num(ultimoTest) : -1e9, lista: number[] = [];
    for (let w = sems - 1; w >= 0; w--) { const d0 = fin - T - (w + 1) * 7, falta = z - ult > 35 && w >= sems - 2 && !lista.length, i = (des(w) ? [5, 4, 3] : falta ? [2, 3, 5, 4] : []).find((x) => vale(d0 + x)); if (i !== undefined) lista.push(d0 + i); }
    for (const k of lista) if (k - Math.max(ult, ...tests) >= 21) tests.add(k);
    let f = ini.forma, a = ini.fatiga, peor = 0, run = seguidos; const cache = new Map<number, { t: Tipo[]; c: number[] }>();
    for (let k = z; k < fin; k++) {
      const { d0, fase, w } = de(k), n = fase === 'afinar' ? Math.min(7, T - (fin - d0 - Math.min(T, fin - d0))) : 7; let b = cache.get(d0);
      if (!b) {
        const ds = Array.from({ length: fase === 'afinar' ? (d0 + 7 > fin ? fin - d0 : Math.min(7, fin - d0 - Math.floor((fin - d0 - 1) / 7) * 7)) : n }, (_, i) => d0 + i), t = tipos(ds, fase, libres, reparto, new Set(fx.keys()), tests);
        ds.forEach((d, i) => { if (t[i] === 'evento' || t[i] === 'test') return; if (fin - d === 1) t[i] = 'activa'; else if (fin - d === 2 && T >= 4) t[i] = 'descanso'; else if (valle && d - z < 3 && MULT[t[i]] > 0.65) t[i] = 'suave'; });
        const act = porHora * 0.35, prueba = porHora * RITMO.test * 1.1, pesos = ds.map((d, i) => (t[i] === 'activa' ? 0 : MULT[t[i]]) * (fase === 'afinar' ? s[T - (fin - d)] : 1)), sum = pesos.reduce((x, y) => x + y, 0), quiere = fase === 'afinar' ? L * (ds.reduce((q, d) => q + s[T - (fin - d)], 0) / 7) * (valle && B <= 0 ? 0.6 : 1) : nivel[w], fijo = ds.reduce((q, d, i) => q + (fx.get(d) ?? (t[i] === 'test' ? prueba : 0)), 0), uni = sum ? Math.max(0, quiere - fijo) / sum : 0;
        let c = ds.map((d, i) => (t[i] === 'evento' ? fx.get(d)! : t[i] === 'activa' ? act : t[i] === 'test' ? prueba : Math.min(tope, pesos[i] * uni))); const horas = c.reduce((q, v, i) => q + v / (porHora * RITMO[t[i]]), 0), lim = hs === null ? null : ((hs * ds.length) / 7) * (fase === 'afinar' && B > 0 ? ds.reduce((q, d) => q + s[T - (fin - d)], 0) / ds.length : fase === 'descarga' ? 0.72 : 1); if (lim !== null && horas > lim) c = c.map((v, i) => (t[i] === 'evento' || t[i] === 'test' ? v : (v * lim) / horas));
        // La salida larga crece cada semana hacia lo que pide el evento (el 80 %, hasta 4 h y media), quitando carga de los demás días.
        const il = t.indexOf('largo'); if (il >= 0 && meta && meta.horas >= 1.5) {
          const quiereH = Math.min(0.8 * meta.horas, 4.5), parte = Math.min(quiereH, Math.max(1.25, meta.larga)), orden = nivel.map((_, j) => j).filter((j) => !des(j)).reverse(), q = Math.min((parte + ((quiereH - parte) * (orden.indexOf(w) + 1)) / orden.length) * porHora * RITMO.largo, 0.45 * c.reduce((x, y) => x + y, 0)), otros = ['suave', 'fondo', 'calidad'], hay = c.reduce((x, y, i) => x + (otros.includes(t[i]) ? y : 0), 0), falta = q - c[il];
          if (falta > 0 && hay > falta * 1.5) c = c.map((v, i) => (i === il ? q : otros.includes(t[i]) ? v * (1 - falta / hay) : v));
        }
        // Un evento no convierte su semana en cinco días parado: al día siguiente se descansa y el resto se rueda suave.
        const corto = Math.min(porHora * RITMO.suave * 0.75, base / 14); let quedan = pico.horas === null ? Infinity : (pico.horas * ds.length) / 7 - c.reduce((q, v, i) => q + v / (porHora * RITMO[t[i]]), 0); if (t.includes('evento') && fase !== 'afinar') c = c.map((v, i) => { if (v >= corto || quedan < corto / (porHora * RITMO.suave) || !['suave', 'fondo', 'calidad', 'largo'].includes(t[i]) || t[i - 1] === 'evento' || fx.has(ds[i] - 1)) return v; quedan -= (corto - v) / (porHora * RITMO.suave); t[i] = 'suave'; return corto; });
        b = { t, c }; cache.set(d0, b);
      }
      const i = k - d0, tipo = b.t[i], para = tipo !== 'evento' && tipo !== 'test' && (run >= SEGUIDOS || (run === SEGUIDOS - 1 && tests.has(k + 1))), c = para || (b.c[i] < 8 && tipo !== 'evento') ? 0 : b.c[i], q: Tipo = c ? tipo : 'descanso';
      dias.push({ dia: iso(k), faltan: fin - k, fase, tipo: q, carga: Math.round(c), min: c ? Math.round((c / (porHora * RITMO[q])) * 12) * 5 : 0, punta: punta(f, a, peso), forma: f, fatiga: a, ...(para ? { racha: run } : {}) });
      const v = k === z ? Math.max(c, m.get(hoy) ?? 0) : c; run = v >= 20 ? run + 1 : 0; if (f - a < peor && k - z > 7) peor = f - a; f += (v - f) / t1; a += (v - a) / t2;
    }
    let salto = 0; for (let i = 7; i < dias.length; i++) salto = Math.max(salto, dias[i].forma - dias[i - 7].forma); return { dias, llega: { punta: punta(f, a, peso), forma: f, fatiga: a }, vale: peor >= -30 && salto <= 6, T, g };
  };
  const Ts = D >= 28 ? [10, 14] : D >= 18 ? [8, 10] : [Math.min(7, D)], todos = Ts.flatMap((T) => (D > T ? sube : [0]).map((g) => haz(T, g))), buenos = todos.filter((x) => x.vale), p = (buenos.length ? buenos : todos.filter((x) => !x.g)).reduce((x, y) => (y.llega.punta > x.llega.punta + 0.05 ? y : x));
  let f = ini.forma, a = ini.fatiga; const usual = en(28, 0) / 28; for (let k = 0; k < D; k++) { const v = k ? usual : Math.max(usual, m.get(hoy) ?? 0); f += (v - f) / t1; a += (v - a) / t2; }
  const mejor = h.filter((x) => num(x.dia) > z - 365).reduce<{ v: number; dia: string } | null>((q, x) => (!q || x.punta > q.v ? { v: x.punta, dia: x.dia } : q), null), carga7 = p.dias.filter((d) => d.fase === 'carga'), hh = carga7.length ? (carga7.reduce((q, d) => q + d.min, 0) / 60 / carga7.length) * 7 : (p.dias.reduce((q, d) => q + d.min, 0) / 60 / p.dias.length) * 7;
  const margen = 1.28 * incierto(p.dias.map((d) => d.carga), modelo, vaiven(m, z));
  return { dias: p.dias, llega: p.llega, margen, igual: punta(f, a, peso), hoy: ini.punta, mejor, afinar: p.T, subida: p.g, base, horas: hh };
}
/** Cuánto se apartan sus semanas de lo que venía haciendo: la carga de cada una frente a la media de las cuatro de antes. */
export function vaiven(m: Map<string, number>, z: number): number {
  const s = (k: number) => { let q = 0; for (let j = k - 7; j < k; j++) q += m.get(iso(j)) ?? 0; return q; }, r: number[] = []; for (let i = 0; i < 26; i++) { const k = z - i * 7, antes = (s(k - 7) + s(k - 14) + s(k - 21) + s(k - 28)) / 4; if (antes > 60) r.push(s(k) / antes); }
  if (r.length < 6) return 0.25; const md = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1], c = md(r); return Math.max(0.1, Math.min(0.4, 1.4826 * md(r.map((x) => Math.abs(x - c)))));
}
/** Cuánto puede moverse la punta final si cada semana sale un poco más o menos cargada de lo previsto. */
export function incierto(carga: number[], { t1, t2, r }: Modelo, sd: number): number {
  const D = carga.length; let v = 0; for (let a = D; a > 0; a -= 7) { let q = 0; for (let j = Math.max(0, a - 7); j < a; j++) { const n = D - 1 - j; q += carga[j] * ((1 / t1) * (1 - 1 / t1) ** n - r * (1 / t2) * (1 - 1 / t2) ** n); } v += (q * sd) ** 2; } return Math.sqrt(v);
}
export interface Hoy { tipo: Tipo; carga: number; min: number; /** Por qué cambia frente al plan. */ cambio: 'afloja' | 'calma' | null }
/** El cuerpo manda: con señales malas, hoy se recorta aunque el plan pida más. Mañana se vuelve a calcular. */
export function hoyToca(d: DiaPlan, nivel: Nivel | null): Hoy {
  const corta = (x: number, cambio: 'afloja' | 'calma'): Hoy => { const c = Math.round(d.carga * x), r = d.min ? d.carga / (d.min / 60) / RITMO[d.tipo] : 0; return { tipo: 'suave', carga: c, min: r ? Math.round((c / (r * RITMO.suave)) * 12) * 5 : 0, cambio }; };
  if (d.tipo === 'descanso' || d.tipo === 'evento') return { tipo: d.tipo, carga: d.carga, min: d.min, cambio: null };
  // Un test cansado no sirve: se deja para otro día.
  if (d.tipo === 'test' && (nivel === 'afloja' || nivel === 'calma')) return corta(nivel === 'afloja' ? 0.35 : 0.55, nivel); if (nivel === 'afloja') return corta(0.4, 'afloja'); if (nivel === 'calma' && (d.tipo === 'calidad' || d.tipo === 'largo' || d.tipo === 'fondo')) return corta(0.6, 'calma'); return { tipo: d.tipo, carga: d.carga, min: d.min, cambio: null };
}
/** Días de la semana en los que suele salir: al menos una de cada tres semanas de las últimas doce. */
export function diasUsuales(cs: Carga[], hoy: string): number[] { const m = cargaDia(cs), n = Array(7).fill(0) as number[], z = num(hoy); for (let k = z - 84; k < z; k++) if ((m.get(iso(k)) ?? 0) > 0) n[sem(k)]++; const l = n.flatMap((x, d) => (x >= 4 ? [d] : [])); return l.length >= 2 ? l : [0, 1, 2, 3, 4, 5, 6]; }
/** Media de una semana alrededor de cada día, para que el sube y baja de cada salida no parezca un pico. */
export const suaviza = (v: number[], n = 3) => v.map((_, i) => { const q = v.slice(Math.max(0, i - n), i + n + 1); return q.reduce((a, b) => a + b, 0) / q.length; });
/** Picos y valles de una serie: solo los que sobresalen de verdad. */
export function extremos(v: number[], min: number): { i: number; pico: boolean }[] {
  const r: { i: number; pico: boolean }[] = []; let hi = 0, lo = 0, dir = 0;
  v.forEach((x, i) => { if (x > v[hi]) hi = i; if (x < v[lo]) lo = i; if (dir >= 0 && v[hi] - x >= min) { r.push({ i: hi, pico: true }); dir = -1; lo = i; } else if (dir <= 0 && x - v[lo] >= min) { r.push({ i: lo, pico: false }); dir = 1; hi = i; } }); return r;
}

/** Tests que hacen falta en un año para ajustar el modelo a una persona. Con menos, cualquier ajuste sería ruido. */
export const MIN_TESTS = 4;
export interface Aprendido { modelo: Modelo; n: number; /** Vatios de 20 minutos según la punta, y su margen. null si los tests no siguen a la carga. */ vatios: ((punta: number) => number) | null; margen: number }
/**
 * Ajusta el modelo a los tests del último año. Cada combinación de duraciones y peso de la fatiga se compara con los vatios de los tests,
 * y alejarse de lo habitual cuesta: con pocos tests manda lo que se sabe de los ciclistas en general, y con más, esta persona.
 */
export function aprende(cs: Carga[], tests: Test[], hoy: string): Aprendido {
  const l = tests.filter((x) => x.w > 0 && num(hoy) - num(x.dia) < 365 && x.dia <= hoy), nada: Aprendido = { modelo: NORMAL, n: l.length, vatios: null, margen: 0 }; if (l.length < MIN_TESTS) return nada;
  let sol: { p: number; m: Modelo; a: number; b: number; s: number } | null = null; const my = l.reduce((q, x) => q + x.w, 0) / l.length, ruido = (0.02 * my) ** 2;
  for (const t1 of [28, 35, 42, 50, 60]) for (const t2 of [4, 5.5, 7, 9, 12]) for (const r of [0.15, 0.25, 1 / 3, 0.5, 0.7]) {
    const m = { t1, t2, r }, h = new Map(historia(cs, hoy, m).map((x) => [x.dia, x.punta])), q = l.flatMap((x) => (h.has(x.dia) ? [[h.get(x.dia)!, x.w]] : [])); if (q.length < MIN_TESTS) continue;
    const mx = q.reduce((c, x) => c + x[0], 0) / q.length, mw = q.reduce((c, x) => c + x[1], 0) / q.length, sxx = q.reduce((c, x) => c + (x[0] - mx) ** 2, 0), b = sxx ? Math.max(0, q.reduce((c, x) => c + (x[0] - mx) * (x[1] - mw), 0) / sxx) : 0, s = q.reduce((c, x) => c + (x[1] - mw - b * (x[0] - mx)) ** 2, 0) / q.length;
    const lejos = Math.log(t1 / 42) ** 2 / 0.09 + Math.log(t2 / 7) ** 2 / 0.16 + Math.log(r * 3) ** 2 / 0.25, p = (q.length * s) / ruido + lejos * 2; if (!sol || p < sol.p) sol = { p, m, a: mw - b * mx, b, s };
  }
  if (!sol) return nada; const v = l.reduce((q, x) => q + (x.w - my) ** 2, 0) / l.length, sigue = sol.b > 0 && sol.s < 0.6 * v, { a, b, s, m } = sol; return { modelo: sigue ? m : NORMAL, n: l.length, vatios: sigue ? (p) => a + b * p : null, margen: Math.max(0.03 * my, 2 * Math.sqrt(s)) };
}
/** Salidas recientes que parecen un test sin confirmar: un 20 minutos casi tan bueno como el mejor de los 90 días de antes, o en el día previsto. */
export function dudosas<S extends { id: string; inicio: number; ejemplo?: boolean; resumen: { mejores: Record<number, number> } }>(ss: S[], ya: ReadonlySet<string>, ahora: number, dias = 7): { s: S; w: number }[] {
  const w = (s: S) => s.resumen.mejores[1200] ?? 0, l = ss.filter((s) => !s.ejemplo && w(s) > 0); return l.filter((s) => s.inicio * 1000 > ahora - dias * DIA && !ya.has(s.id)).filter((s) => { const antes = l.filter((x) => x !== s && x.inicio < s.inicio && x.inicio > s.inicio - 90 * 86400).map(w); return antes.length >= 3 && w(s) >= 0.97 * Math.max(...antes); }).map((s) => ({ s, w: w(s) })).sort((a, b) => b.s.inicio - a.s.inicio);
}
export type Vista = 'todo' | 'mes' | 'quincena' | 'semana';
const mas = (d: string, n: number) => iso(num(d) + n);
/** Primer y último día del mes, la quincena o la semana de un día. */
export function ventana(d: string, v: Exclude<Vista, 'todo'>): [string, string] {
  const [a, m, n] = d.split('-').map(Number), fin = new Date(Date.UTC(a, m, 0)).getUTCDate(), en = (x: number) => `${d.slice(0, 8)}${String(x).padStart(2, '0')}`; if (v === 'mes') return [en(1), en(fin)]; if (v === 'quincena') return n <= 15 ? [en(1), en(15)] : [en(16), en(fin)];
  const l = mas(d, -((new Date(`${d}T12:00Z`).getUTCDay() + 6) % 7)); return [l, mas(l, 6)];
}
