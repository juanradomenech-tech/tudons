import { media, PAUSA, porSegundo, potenciaNormalizada, VEL_PARADO } from './analisis';
import { crearSeguidor } from './directo';
import { crearPasos, type Desde, type Paso } from './pasos';
import { buscarPuertos } from './recorrido';
import type { Series } from './salida';
import { repartirTiempo } from './tiempos';
import type { Puerto, PuntoRecorrido, Recorrido } from './tipos';

export interface PuertoHecho { puerto: Puerto; seg: number; previsto: number | null; w: number; fc: number; vam: number }
/** Lo que pasó de verdad en el recorrido de un evento, a partir de la grabación de la salida. Tiempos en ms; duraciones en segundos. */
export interface Realizado {
  salio: number; llego: number | null; pasos: Paso[]; hastaKm: number;
  /** De la salida a la meta, o hasta donde se llegó. */
  total: number; parado: number;
  /** Rodando, sin paradas: lo mismo que da el ciclocomputador. */
  marcha: number; velMarcha: number;
  /** Paradas de 15 s o más, con el km del recorrido. */
  paradas: { km: number; seg: number }[]; vel: number; dif: number | null;
  /** `dif` descuenta las paradas si se cuenta «desde que salgo». */
  /** Diferencia con el objetivo a lo largo del recorrido, en segundos. */
  curva: { km: number[]; dif: number[] } | null;
  puertos: PuertoHecho[]; w: number; wNorm: number; fc: number; fcMax: number; cad: number; kj: number;
}
const ok = (x: number) => !Number.isNaN(x);

/** null si la salida no pasa por el recorrido o apenas lo toca. */
export function compararConEvento(r: Recorrido, puntos: PuntoRecorrido[], objetivoSeg: number | null, salidaMs: number, salida: string, desde: Desde, inicioSeg: number, s: Series): Realizado | null {
  const sigue = crearSeguidor(r), vigia = crearPasos(r, puntos, objetivoSeg, salidaMs, salida, null, desde), pasos: Paso[] = [], km: number[] = [], ts: number[] = [], is: number[] = [];
  // Milisegundos en pausa hasta cada registro, igual que los cuenta el resumen de la salida.
  const pau = new Float64Array(s.t.length); for (let i = 1; i < s.t.length; i++) { const dt = s.t[i] - s.t[i - 1]; pau[i] = pau[i - 1] + (dt <= PAUSA && s.vel[i] >= VEL_PARADO ? 0 : dt * 1000); }
  let llego: number | null = null, sobre = 0, leidas = 0, empezo = false;
  for (let i = 0, u = -9; i < s.t.length; i++) {
    if (!ok(s.lat[i]) || !ok(s.lon[i]) || s.t[i] - u < 2) continue; u = s.t[i];
    const p = sigue(s.lat[i], s.lon[i], (inicioSeg + s.t[i]) * 1000 + 1); if (!p) continue;
    // Quien va rodando hasta la salida aún no ha empezado.
    if (!empezo && p.fuera) continue; empezo = true; leidas++; if (!p.fuera) sobre++;
    pasos.push(...vigia.lee(p, pau[i]));
    if (p.km > (km[km.length - 1] ?? -1)) { km.push(p.km); ts.push(p.t); is.push(i); }
    if (p.estado === 'meta') { llego = p.t; break; }
  }
  // La meta se da por cruzada unos metros antes. Si la grabación se paró ahí mismo, manda el aparato: así los tiempos son los suyos.
  const ultI = s.t.length - 1, finGrab = (inicioSeg + s.t[ultI]) * 1000; if (llego !== null && finGrab > llego && finGrab - llego <= 60_000) { llego = finGrab; is[is.length - 1] = ultI; ts[ts.length - 1] = finGrab; const m = pasos.find((p) => p.meta); if (m) { m.t = finGrab; if (m.objetivo !== null) { if (desde === 'salgo') m.objetivo += Math.max(0, pau[ultI] - vigia.memoria.parado!); m.dif = (finGrab - m.objetivo) / 1000; } } }
  const hastaKm = km[km.length - 1] ?? 0, salio = vigia.memoria.salio;
  if (salio === null || hastaKm < r.distanciaKm * 0.5 || sobre < leidas * 0.6) return null;
  /** Hora de paso por un kilómetro, interpolada. */
  const en = (x: number) => { let a = 0, b = km.length - 1; if (x > km[b]) return null; while (a < b) { const m = (a + b) >> 1; if (km[m] < x) a = m + 1; else b = m; } if (a === 0) return { t: ts[0], i: is[0], p: pau[is[0]] }; const f = (x - km[a - 1]) / (km[a] - km[a - 1]); return { t: ts[a - 1] + f * (ts[a] - ts[a - 1]), i: is[a], p: pau[is[a - 1]] + f * (pau[is[a]] - pau[is[a - 1]]) }; };
  const plan = objetivoSeg ? repartirTiempo(r, objetivoSeg) : null, fin = llego ?? ts[ts.length - 1], total = (fin - salio) / 1000;
  const i0 = Math.max(0, s.t.findIndex((x) => (inicioSeg + x) * 1000 >= salio - 2000)), i1 = is[is.length - 1], tr = (v: number[], a = i0, b = i1) => v.slice(a, b + 1), pot = s.ene ?? s.w;
  let mueve = 0; for (let i = i0 + 1; i <= i1; i++) { const dt = s.t[i] - s.t[i - 1]; if (dt <= PAUSA && s.vel[i] >= VEL_PARADO) mueve += dt; }
  const paradas: Realizado['paradas'] = [], kmDe = (i: number) => { let a = 0; while (a < is.length - 1 && is[a] < i) a++; return km[a]; };
  // Con pausa automática el aparato deja un hueco; sin ella, registros a velocidad casi nula.
  let desdeI = -1; for (let i = i0 + 1; i <= i1; i++) { const q = s.t[i] - s.t[i - 1] > PAUSA || s.vel[i] < VEL_PARADO; if (q && desdeI < 0) desdeI = i - 1; if ((!q || i === i1) && desdeI >= 0) { const seg = s.t[q ? i : i - 1] - s.t[desdeI]; if (seg >= 15) paradas.push({ km: kmDe(desdeI), seg }); desdeI = -1; } }
  const dist = s.km[i1] - s.km[i0] > hastaKm * 0.8 ? s.km[i1] - s.km[i0] : hastaKm;
  const w1 = porSegundo(tr(s.t), tr(pot)), fcs = tr(s.fc).filter(ok), tieneW = tr(s.w).some((x) => x > 0);
  // Con hora oficial de verdad se cuenta desde ella; si se salió a otra hora, desde que se echó a rodar.
  const cero = desde === 'oficial' && Math.abs(salio - salidaMs) <= 3600_000 ? salidaMs : salio, neto = (t: number, p: number) => (t - cero - (desde === 'salgo' ? p - vigia.memoria.antes! : 0)) / 1000;
  let curva: Realizado['curva'] = null;
  if (plan) { const n = 240, ks: number[] = [], ds: number[] = []; for (let j = 0; j <= n; j++) { const x = (j / n) * r.distanciaKm, q = en(x); if (!q) break; ks.push(x); ds.push(j === 0 ? (salio - cero) / 1000 : neto(q.t, q.p) - plan(x)); } if (llego !== null && ks[ks.length - 1] < r.distanciaKm) { ks.push(r.distanciaKm); ds.push(neto(llego, pau[i1]) - plan(r.distanciaKm)); } curva = { km: ks, dif: ds }; }
  return {
    salio, llego, pasos, hastaKm, total, parado: Math.max(0, total - mueve), paradas, marcha: mueve, velMarcha: mueve ? (dist / mueve) * 3600 : NaN, vel: total ? (hastaKm / total) * 3600 : NaN,
    dif: plan ? neto(fin, pau[i1]) - plan(llego !== null ? r.distanciaKm : hastaKm) : null, curva,
    puertos: (r.ele.length ? buscarPuertos(r) : []).flatMap((p) => { const a = en(p.iniKm), b = en(p.finKm); if (!a || !b) return []; const seg = (b.t - a.t - (desde === 'salgo' ? b.p - a.p : 0)) / 1000; return [{ puerto: p, seg, previsto: plan ? plan(p.finKm) - plan(p.iniKm) : null, w: tieneW ? media(porSegundo(tr(s.t, a.i, b.i), tr(pot, a.i, b.i))) : NaN, fc: media(tr(s.fc, a.i, b.i)), vam: seg ? (p.desnivel / seg) * 3600 : NaN }]; }),
    w: tieneW ? media(w1) : NaN, wNorm: tieneW ? potenciaNormalizada(w1) : NaN, fc: fcs.length ? media(fcs) : NaN, fcMax: fcs.length ? fcs.reduce((a, b) => Math.max(a, b)) : NaN,
    cad: media(tr(s.cad).map((x) => (x > 0 ? x : NaN))), kj: tieneW ? w1.reduce((a, x) => a + (ok(x) ? x : 0), 0) / 1000 : NaN,
  };
}
