import { forma, type Carga, type Clave } from './forma';
import { curva } from './forma42';
import { diaLocal } from './formato';
import { diasOrdenados, type DatosWhoop, type DiaWhoop } from './whoop';
/**
 * Índice Tudons, de 0 a 100: cómo está hoy esta persona frente a sí misma. 70 es su día habitual.
 * Cinco partes, cada una frente a sus 30 noches anteriores; encima, las señales de la semana que se salen de lo suyo restan. No diagnostica nada: sin límites clínicos.
 */
export const HABITUAL = 70, PARTES = ['corazon', 'recuperacion', 'constantes', 'sueno', 'carga'] as const;
export type Parte = (typeof PARTES)[number];
/** Cuánto pesa cada parte y cuánto mueve la nota cada margen. No está en el código, que es público: se lee de `ajustes/indice`. */
export interface Receta { p: Record<Parte, number>; /** Dentro de la carga. */ e: { forma: number; fatiga: number; frescura: number; pasos: number; esfuerzo: number }; sube: number; baja: number; resta: number; tope: number }
export const recetaBuena = (x: unknown): x is Receta => { const r = x as Receta | null; return !!r?.p && !!r.e && PARTES.every((k) => r.p[k] >= 0) && [r.e.forma, r.e.fatiga, r.e.frescura, r.e.pasos, r.e.esfuerzo].every((v) => v >= 0) && [r.sube, r.baja, r.resta, r.tope].every((v) => typeof v === 'number' && v >= 0); };
export type Aviso = Exclude<Clave, 'deuda' | 'fresc' | 'rec' | 'suave'>;
export interface Medido { k: 'vfc' | 'rep' | 'rec' | 'resp' | 'piel' | 'o2' | 'dur' | 'repara' | 'rend' | 'ef' | 'forma' | 'fatiga' | 'frescura' | 'pasos' | 'esfuerzo'; v: number; suele: number | null }
export interface IndiceDia { dia: string; v: number; partes: Partial<Record<Parte, { v: number; datos: Medido[] }>>; avisos: Aviso[]; /** Ya cuenta la salida de ese día. */ rodado: boolean }
export type Banda = 'alto' | 'habitual' | 'bajo' | 'muyBajo';
export const banda = (v: number): Banda => (v >= 80 ? 'alto' : v >= 60 ? 'habitual' : v >= 40 ? 'bajo' : 'muyBajo');

const num = (d: string) => Math.round(Date.parse(`${d}T00:00Z`) / 864e5), iso = (n: number) => new Date(n * 864e5).toISOString().slice(0, 10), lim = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const med = (l: number[]) => { const s = [...l].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; }, media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
type Lee = (d: DiaWhoop) => number | undefined;
const repara: Lee = (d) => (d.s?.prof !== undefined && d.s.rem !== undefined ? d.s.prof + d.s.rem : undefined);
interface Noche { n: number; d: DiaWhoop }

/** Los últimos `cuantos` días, del más antiguo al más nuevo. Faltan los días sin datos suficientes. */
export function indices(cs: Carga[], w: DatosWhoop | null | undefined, hoy: string, ahora: number, q: Receta, cuantos = 30): IndiceDia[] {
  const nota = (z: number) => lim(HABITUAL + (z >= 0 ? q.sube : q.baja) * z, 10, 100);
  const vistas = new Set<number>(), l: Noche[] = (w ? diasOrdenados(w) : []).flatMap((d) => { const n = num(diaLocal((d.s?.fin ?? d.c!.ini!) / 1000)); return (!d.s && !d.r) || vistas.has(n) ? [] : (vistas.add(n), [{ n, d }]); });
  const fs = new Map(curva(cs, hoy).map((x) => [x.dia, x])), h = num(hoy), r: IndiceDia[] = [];
  /** Márgenes de una noche frente a las 30 anteriores (mínimo 10). La mediana no se mueve por noches raras. */
  const z1 = (i: number, f: Lee, signo: 1 | -1, suelo: number, log: boolean) => { const g = log ? Math.log : (x: number) => x, v = f(l[i].d), b = l.slice(i + 1).filter((x) => l[i].n - x.n <= 30).map((x) => f(x.d)).filter((x): x is number => !!x && x > 0); if (!v || b.length < 10) return null; const m = med(b.map(g)), an = Math.max(suelo, 1.4826 * med(b.map((x) => Math.abs(g(x) - m)))); return { z: lim((signo * (g(v) - m)) / an, -3, 2), v, suele: media(b) }; };
  /** La última noche pesa la mitad y las dos de antes, el resto. */
  const z3 = (i: number, f: Lee, signo: 1 | -1, suelo: number, log = false) => { const a = z1(i, f, signo, suelo, log); if (!a) return null; let s = a.z * 2, p = 2; for (const k of [1, 2]) { const j = i + k; if (l[j] && l[i].n - l[j].n <= 3) { const x = z1(j, f, signo, suelo, log); if (x) { s += x.z; p++; } } } return { ...a, z: s / p }; };
  for (let n = h - cuantos + 1; n <= h; n++) {
    const dia = iso(n), partes: IndiceDia['partes'] = {}, i = l.findIndex((x) => x.n <= n), corte = n === h ? ahora : (n + 1) * 864e5 - 1, avisos: Aviso[] = [];
    // La noche de ese día o, si aún no ha llegado, la anterior.
    if (i >= 0 && n - l[i].n <= 1) {
      const junta = (p: Parte, ds: [Medido['k'], ReturnType<typeof z3>, number][]) => { const hay = ds.filter((x) => x[1]); if (hay.length) partes[p] = { v: Math.round(nota(hay.reduce((a, x) => a + x[1]!.z * x[2], 0) / hay.reduce((a, x) => a + x[2], 0))), datos: hay.map(([k, x]) => ({ k, v: x!.v, suele: x!.suele })) }; };
      junta('corazon', [['vfc', z3(i, (d) => d.r?.vfc, 1, 0.08, true), 1], ['rep', z3(i, (d) => d.r?.rep, -1, 1.5), 1]]);
      junta('sueno', [['dur', z3(i, (d) => d.s?.dur, 1, 30), 2], ['repara', z3(i, repara, 1, 20), 1], ['rend', z3(i, (d) => d.s?.rend, 1, 5), 1], ['ef', z3(i, (d) => d.s?.ef, 1, 3), 1]]);
      junta('recuperacion', [['rec', z3(i, (d) => d.r?.p, 1, 10), 1]]);
      // Las constantes no tienen un «mejor»: dentro de lo suyo no mueven la nota, y manda la que más se aleja.
      const cs3 = ([['resp', (d) => d.s?.resp, -1, 0.4], ['piel', (d) => d.r?.piel, 0, 0.3], ['o2', (d) => d.r?.o2, 1, 0.7]] as [Medido['k'], Lee, 1 | -1 | 0, number][]).flatMap(([k, f, signo, suelo]) => { const x = z1(i, f, signo || 1, suelo, false); return x ? [{ k, v: x.v, suele: x.suele, z: Math.min(0, (signo ? x.z : -Math.abs(x.z)) + 1) }] : []; });
      if (cs3.length) partes.constantes = { v: Math.round(nota(Math.min(...cs3.map((x) => x.z)))), datos: cs3.map(({ k, v, suele }) => ({ k, v, suele })) };
    }
    const f = fs.get(dia), rodado = !!f && f.carga > 0;
    // Antes de salir, la frescura con la que se amanece; después, la que deja la salida.
    // Pasos y esfuerzo: los de ese día. Hoy aún no ha acabado, así que mandan los de ayer hasta que se pase de lo habitual.
    const delDia = (g: Lee) => { const b = l.filter((x) => x.n < n && n - x.n <= 30 && x.d.c?.fin).map((x) => g(x.d)).filter((x): x is number => !!x), en = (k: number) => { const d = l.find((x) => x.n === k)?.d; return d && g(d); }; if (b.length < 10) return null; const u = med(b), hoyV = en(n), v = n < h || (hoyV ?? 0) > u ? hoyV : en(n - 1); return v ? { v, u, m: media(b) } : null; }, pa = delDia((d) => d.c?.pas), ez = delDia((d) => d.c?.esf);
    let fr: number | null = null; const ds: { k: Medido['k']; v: number; suele: number | null; n: number; p: number }[] = []; if (f && f.forma > 0) {
      fr = rodado ? f.forma - f.fatiga : f.frescura;
      // Forma y fatiga, frente a su mediana de los 90 días de antes: más forma suma; más fatiga y menos frescura restan.
      const v90 = Array.from({ length: 90 }, (_, k) => fs.get(iso(n - 1 - k))).filter((x) => !!x), mf = v90.length >= 21 ? med(v90.map((x) => x.forma)) : null, mt = v90.length >= 21 ? med(v90.map((x) => x.fatiga)) : null;
      ds.push({ k: 'frescura', v: fr, suele: null, n: lim(75 + (fr / f.forma) * 100, 10, 95), p: q.e.frescura });
      if (mf && mt) ds.unshift({ k: 'forma', v: f.forma, suele: mf, n: lim(HABITUAL + (f.forma / mf - 1) * 100, 20, 100), p: q.e.forma }, { k: 'fatiga', v: f.fatiga, suele: mt, n: lim(HABITUAL - (f.fatiga / mt - 1) * 60, 10, 95), p: q.e.fatiga });
    }
    if (ez) ds.push({ k: 'esfuerzo', v: ez.v, suele: ez.m, n: lim(HABITUAL - (ez.v / ez.u - 1) * 40, 30, 85), p: q.e.esfuerzo });
    if (pa) ds.push({ k: 'pasos', v: pa.v, suele: pa.m, n: lim(HABITUAL - (pa.v / pa.u - 1) * 25, 30, 85), p: q.e.pasos });
    if (ds.length) { partes.carga = { v: Math.round(ds.reduce((a, x) => a + x.n * x.p, 0) / (ds.reduce((a, x) => a + x.p, 0) || 1)), datos: ds.map(({ k, v, suele }) => ({ k, v, suele })) };
    }
    const ps = Object.keys(partes) as Parte[]; if (!partes.corazon && !partes.sueno) continue; if (ps.length < 2) continue;
    // Las mismas señales que dan el consejo de la portada, para que los dos digan lo mismo. La carga y la frescura ya puntúan.
    const wd: DatosWhoop = { dias: Object.fromEntries(l.filter((x) => x.n <= n).map((x) => [String(x.n), x.d])) }, fo = forma(cs.filter((c) => c.t <= corte), wd, corte, fr);
    for (const s of fo?.senales ?? []) if (s.mal && s.k !== 'deuda' && s.k !== 'suave' && s.k !== 'fresc' && s.k !== 'rec') avisos.unshift(s.k);
    const base = ps.reduce((a, p) => a + partes[p]!.v * q.p[p], 0) / (ps.reduce((a, p) => a + q.p[p], 0) || 1);
    r.push({ dia, v: Math.round(lim(base - Math.min(q.tope, q.resta * avisos.length), 0, 100)), partes, avisos, rodado });
  }
  return r;
}
