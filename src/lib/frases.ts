import type { NocheDia } from '@tudons/core';
import { dormidoDe } from '@tudons/core';
import { posDia, type Anio } from './anios';
import type { Carga } from './forma';
import type { MesPotencia } from './potencia';
import type { Salida } from './salidas';
/** Lo más importante de cada gráfico, en cifras. Sin datos para comparar, null: no se dice nada. */
const DIA = 864e5;
export function deCarga(cs: Carga[], ss: Salida[], ahora: number) {
  const suma = (a: number, b: number) => cs.filter((c) => c.t > ahora - a * DIA && c.t <= ahora - b * DIA).reduce((q, c) => q + c.v, 0), v = suma(28, 0), antes = suma(56, 28); if (!v || !antes) return null;
  return { v, dif: Math.round((v / antes - 1) * 100), seg: ss.filter((s) => !s.ejemplo && s.inicio * 1000 > ahora - 28 * DIA && s.inicio * 1000 <= ahora).reduce((q, s) => q + s.resumen.marcha, 0) };
}
/** Últimas 30 noches con datos, de los últimos 45 días. */
export function deSueno(l: NocheDia[], hoy: string) { const v = l.filter((n) => dormidoDe(n) > 0 && Date.parse(hoy) - Date.parse(n.dia) < 45 * DIA).sort((a, b) => (a.dia < b.dia ? 1 : -1)).slice(0, 30).map(dormidoDe); return v.length < 7 ? null : { media: v.reduce((a, b) => a + b, 0) / v.length, cortas: v.filter((x) => x < 360).length, n: v.length }; }
/** Los últimos 12 meses contra los 12 anteriores, para que en enero también diga algo. */
export function dePotencia(l: MesPotencia[]) {
  const mejor = (q: MesPotencia[]) => q.reduce<{ w: number; mes: string } | null>((m, x) => (x.v[1200] && x.v[1200].w > (m?.w ?? 0) ? { w: x.v[1200].w, mes: x.mes } : m), null), a = mejor(l.slice(-12)), b = mejor(l.slice(-24, -12)); return a && { ...a, dif: b ? Math.round(a.w) - Math.round(b.w) : null };
}
export function deAnios(l: Anio[], hoy: string) { const [a, b] = l; if (!b || a.a !== Number(hoy.slice(0, 4)) || b.a !== a.a - 1) return null; const i = posDia(hoy); return { km: a.v.km[i], dif: Math.round(a.v.km[i]) - Math.round(b.v.km[i]), con: b.a }; }
/** Parte fuerte de los tres últimos meses completos y de los mismos tres del año anterior. Columnas por mes, de antigua a nueva, con el mes en curso al final. */
export function deIntensidad(l: { v: readonly [number, number, number]; tot: number }[]) {
  const de = (q: typeof l) => { const tot = q.reduce((a, x) => a + x.tot, 0), f = q.reduce((a, x) => a + x.v[2], 0); return q.length === 3 && tot > 5 * 3600 ? { pc: Math.round((f / tot) * 100), seg: f / 3 } : null; }, n = l.length, a = de(l.slice(Math.max(0, n - 4), n - 1)), b = n >= 16 ? de(l.slice(n - 16, n - 13)) : null; return a && { ...a, antes: b };
}
/** Salidas seguidas sin vatios, hasta la última, si antes solía haberlos. */
export function sinVatios(ss: Salida[]): { n: number; id: string } | null {
  const l = ss.filter((s) => !s.ejemplo).sort((a, b) => b.inicio - a.inicio), n = l.findIndex((s) => !Number.isNaN(s.resumen.wMedia)); if (n < 2) return null;
  const antes = l.slice(n, n + 10); return antes.length >= 5 && antes.filter((s) => !Number.isNaN(s.resumen.wMedia)).length >= antes.length / 2 ? { n, id: l[n - 1].id } : null;
}
