import { LIMITES_FC, LIMITES_W, porSegundo } from '@tudons/core';
import { createStore, getMany, set } from 'idb-keyval';
import { leerSeries, type Salida } from './salidas';
/** Segundos a cada vatio y a cada pulsación de una salida. Con esto, cambiar el FTP no obliga a releer las salidas. */
export interface Histo { w: number[]; fc: number[] }
const deposito = createStore('tudons-histogramas', 'histogramas'), clave = (s: Salida) => `${s.principal}|${s.pulso}|${s.resumen.version}`;
export const histo = (v: number[]) => { const r: number[] = []; for (const x of v) { if (!(x >= 0)) continue; const i = Math.min(2500, Math.floor(x)); while (r.length <= i) r.push(0); r[i]++; } return r; };
export type Tres = [suave: number, medio: number, fuerte: number];
/** Suave, medio y fuerte. En vatios, por debajo del 75 %, hasta el 105 % y por encima del FTP; en pulso, 70 % y 80 % del máximo. Son las zonas de cada salida, agrupadas. */
export const CORTES = { w: [LIMITES_W[1], LIMITES_W[3]], fc: [LIMITES_FC[1], LIMITES_FC[2]] } as const;
export function reparto(h: Histo, k: 'w' | 'fc', ref: number): Tres { const r: Tres = [0, 0, 0], [a, b] = CORTES[k]; h[k].forEach((s, x) => { r[x < ref * a ? 0 : x < ref * b ? 1 : 2] += s; }); return r; }
/** Lee lo ya calculado y va calculando el resto, de la más nueva a la más antigua, sin bloquear la pantalla. */
export async function histogramas(ss: Salida[], avisa: (m: Map<string, Histo>, faltan: number) => void, sigue: () => boolean) {
  const m = new Map<string, Histo>(), ya = await getMany<Histo>(ss.map(clave), deposito).catch(() => [] as undefined[]), faltan: Salida[] = [];
  ss.forEach((s, i) => { const h = ya[i]; if (h) m.set(s.id, h); else faltan.push(s); }); if (!sigue()) return; avisa(new Map(m), faltan.length);
  for (let i = 0; i < faltan.length && sigue(); i++) {
    const s = faltan[i]; try { const d = await leerSeries(s); if (d) { const h = { w: histo(porSegundo(d.t, d.w)), fc: histo(porSegundo(d.t, d.fc)) }; m.set(s.id, h); await set(clave(s), h, deposito).catch(() => {}); } } catch { /* sin series: esa salida no cuenta */ }
    if (i % 8 === 7 || i === faltan.length - 1) { if (!sigue()) return; avisa(new Map(m), faltan.length - i - 1); await new Promise((r) => setTimeout(r, 0)); }
  }
}
