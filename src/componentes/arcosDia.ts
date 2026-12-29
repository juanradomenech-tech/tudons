import { t } from '../i18n/es';
import { ent, horasMin, km1 } from '../lib/formato';
import { mediaDe, type DiaWhoop } from '../lib/whoop';
import { franja, type Arco } from './Arcos';
const T = t.cuerpo, W = t.whoop, D = t.tuDia;
export const kcal = (kj: number) => kj / 4.184, h = (min: number) => horasMin(min * 60);
type Medida = { k: string; n: string; u: string; f: (d: DiaWhoop) => number | undefined; tx: (v: number) => string; cero?: boolean };
/** Un día sin terminar no cuenta en esfuerzo, pasos ni calorías: bajaría la media. */
export const M: Medida[] = [
  { k: 'rec', n: W.rec, u: '%', f: (d) => d.r?.p, tx: ent, cero: true }, { k: 'vfc', n: W.vfc, u: 'ms', f: (d) => d.r?.vfc, tx: ent }, { k: 'rep', n: W.rep, u: 'lpm', f: (d) => d.r?.rep, tx: ent }, { k: 'sue', n: T.suenoH, u: 'h', f: (d) => d.s?.dur, tx: h, cero: true },
  { k: 'esf', n: T.esf, u: '', f: (d) => (d.c?.fin ? d.c.esf : undefined), tx: km1, cero: true }, { k: 'pas', n: T.pasos, u: '', f: (d) => (d.c?.fin ? d.c.pas : undefined), tx: ent, cero: true }, { k: 'kcal', n: T.kcal, u: 'kcal', f: (d) => (d.c?.fin && d.c.kj !== undefined ? kcal(d.c.kj) : undefined), tx: ent, cero: true },
  { k: 'resp', n: T.resp, u: '', f: (d) => d.s?.resp, tx: km1 }, { k: 'o2', n: T.o2, u: '%', f: (d) => d.r?.o2, tx: km1 }, { k: 'piel', n: T.piel, u: '°C', f: (d) => d.r?.piel, tx: km1 },
];
/** La nota del sueño no tiene tendencia propia: va solo en los arcos. */
const med = (k: string) => [...M, NOTA].find((m) => m.k === k)!, NOTA: Medida = { k: 'rend', n: T.rend, u: '%', f: (d) => d.s?.rend, tx: ent };

/** Los datos de WHOOP de un día en arcos, frente a los 30 de antes. En la portada y en cada salida, los mismos. */
const NOCHE = ['rec', 'sue', 'rend'];
export function arcosDia(d: DiaWhoop, ant: DiaWhoop[], ks: string[]): Arco[] {
  const s = d.s, uni = (k: string, x: string) => `${x}${med(k).u ? `\u00a0${med(k).u}` : ''}`;
  const base = (k: string, v: number, mas: string) => { const m = mediaDe(ant, med(k).f); return { m, a: { k, q: t.que[k] ? k : undefined, n: D.corto[k as keyof typeof D.corto], v: med(k).tx(v), u: med(k).u || undefined, de: m === null ? '' : D.sueles(uni(k, med(k).tx(m))), mas: [mas] } }; };
  // Se llena hasta un tope fijo o, si no lo hay, hasta vez y media lo habitual.
  const llena = (k: string, v: number | undefined, tope?: number): Arco[] => { if (v === undefined) return []; const { m, a } = base(k, v, d.c?.fin || NOCHE.includes(k) ? D.completo : D.parcial), x = tope ?? (m ? m * 1.5 : v || 1); return [{ ...a, mas: NOCHE.includes(k) ? [] : a.mas, f: v / x, raya: m ? m / x : undefined }]; };
  const cae = (k: string, v: number | undefined, suelo: number): Arco[] => { if (v === undefined) return []; const z = franja(v, ant.map(med(k).f).filter((x): x is number => typeof x === 'number'), suelo); return [{ ...base(k, v, z ? D.lugar[z.como] : D.pocas).a, punto: z?.punto, banda: z?.banda }]; };
  const que: Record<string, () => Arco[]> = { rec: () => llena('rec', d.r?.p, 100), sue: () => llena('sue', s?.dur, s?.nec), rend: () => llena('rend', s?.rend, 100), vfc: () => cae('vfc', d.r?.vfc, 1.5), rep: () => cae('rep', d.r?.rep, 1), resp: () => cae('resp', s?.resp, 0.3), o2: () => cae('o2', d.r?.o2, 0.5), piel: () => cae('piel', d.r?.piel, 0.2), esf: () => llena('esf', d.c?.esf, 21), pas: () => llena('pas', d.c?.pas), kcal: () => llena('kcal', d.c?.kj === undefined ? undefined : kcal(d.c.kj)) };
  return ks.flatMap((k) => que[k]());
}
