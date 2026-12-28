import { situar } from './posicion';
import { repartirTiempo } from './tiempos';
import type { Recorrido } from './tipos';

/** Última posición publicada. `t` es la hora de la lectura del GPS, no la del envío. */
export interface Posicion { lat: number; lon: number; km: number; t: number; ini: number; estado: 'marcha' | 'parado' | 'meta' | 'fin'; fuera: boolean }
export type EstadoVisto = 'espera' | 'marcha' | 'parado' | 'sinSenal' | 'meta' | 'fin';
/** Sin datos durante 2 minutos se dice «sin señal»: nunca se presenta una posición vieja como actual. */
export const SIN_SENAL_MS = 120_000;
export function estadoVisto(p: Posicion | null, ahora: number): EstadoVisto {
  if (!p) return 'espera';
  if (p.estado === 'meta' || p.estado === 'fin') return p.estado;
  return ahora - p.t > SIN_SENAL_MS ? 'sinSenal' : p.estado;
}

/**
 * Hora estimada de paso como intervalo. Mezcla el plan con el ritmo real, que pesa más cuanto más se ha avanzado.
 * Devuelve milisegundos UTC, o null si ya ha pasado.
 */
export function preverPaso(r: Recorrido, objetivoSeg: number | null, p: Posicion, km: number): { min: number; max: number } | null {
  if (km <= p.km || p.estado === 'meta' || p.estado === 'fin') return null;
  const plan = repartirTiempo(r, objetivoSeg ?? (r.distanciaKm / 23) * 3600), hecho = plan(p.km), real = Math.max(0, (p.t - p.ini) / 1000);
  const peso = Math.min(1, p.km / (0.2 * r.distanciaKm)) * (objetivoSeg ? 0.85 : 1), ritmo = hecho > 60 ? Math.max(0.4, Math.min(3, real / hecho)) : 1;
  const falta = (plan(km) - hecho) * (1 + (ritmo - 1) * peso), margen = Math.max(60, falta * (0.14 - 0.08 * Math.min(1, p.km / r.distanciaKm)));
  return { min: p.t + (falta - margen) * 1000, max: p.t + (falta + margen) * 1000 };
}

/** Convierte lecturas del GPS en posiciones sobre el recorrido. Recuerda el avance para bucles e idas y vueltas. */
export function crearSeguidor(r: Recorrido, previa?: Posicion | null) {
  let ult: Posicion | null = previa ?? null, dentro = previa ? { km: previa.km, t: previa.t } : null; const hist: { t: number; km: number; lat: number; lon: number }[] = [];
  return (lat: number, lon: number, t: number): Posicion | null => {
    if (ult && t <= ult.t) return null;
    // Tras un desvío se cuenta desde que se dejó el recorrido: se puede volver a él más adelante.
    const a = situar(r, lat, lon, dentro ? { km: dentro.km, segundos: (t - dentro.t) / 1000 } : undefined);
    const km = a.fuera ? ult?.km ?? 0 : a.km;
    if (!a.fuera) dentro = { km, t };
    hist.push({ t, km, lat, lon }); while (hist.length > 2 && t - hist[1].t >= 60_000) hist.shift();
    const h = hist[0], movido = Math.hypot((lat - h.lat) * 111195, (lon - h.lon) * 111195 * Math.cos((lat * Math.PI) / 180));
    const quieto = t - h.t >= 50_000 && movido < 30, meta = !a.fuera && km >= r.distanciaKm - 0.05 && (ult?.km ?? 0) > r.distanciaKm * 0.9;
    ult = { lat, lon, km: meta ? r.distanciaKm : km, t, ini: ult?.ini ?? t, fuera: a.fuera, estado: meta ? 'meta' : quieto ? 'parado' : 'marcha' };
    return ult;
  };
}

/** Recorrido en texto corto para enviarlo: diferencias entre puntos, con 1 m y 10 cm de precisión. */
export function empaquetar(r: Recorrido): string {
  const dif = (a: number[], k: number) => { let p = 0; return a.map((x) => { const v = Math.round(x * k), d = v - p; p = v; return d; }); };
  return JSON.stringify([1, Math.round(r.distanciaKm * 1e5) / 1e5, r.desnivelPos, r.desnivelNeg, r.esBucle ? 1 : 0, dif(r.lat, 1e5), dif(r.lon, 1e5), dif(r.ele, 10)]);
}
export function desempaquetarRecorrido(t: string): Recorrido {
  const [v, distanciaKm, pos, neg, b, la, lo, el] = JSON.parse(t); if (v !== 1) throw new Error('version');
  const suma = (a: number[], k: number) => { let p = 0; return a.map((d) => (p += d) / k); }, n = la.length - 1;
  return { distanciaKm, desnivelPos: pos, desnivelNeg: neg, esBucle: !!b, km: la.map((_: number, i: number) => (i / n) * distanciaKm), lat: suma(la, 1e5), lon: suma(lo, 1e5), ele: suma(el, 10) };
}

/** Móvil español en formato internacional, o null. De momento los SMS solo se envían a España. */
export function movilEspanol(x: string): string | null {
  const d = x.replace(/[\s().-]/g, '').replace(/^(\+34|0034)/, ''); return /^[67]\d{8}$/.test(d) ? `+34${d}` : null;
}
/** Teléfono para invitar: español de 9 cifras o de cualquier país con su prefijo (+ o 00). */
export function telefono(x: string): string | null {
  const d = x.replace(/[^\d+]/g, '').replace(/^00/, '+'); if (/^[6-9]\d{8}$/.test(d)) return `+34${d}`; return /^\+[1-9]\d{7,14}$/.test(d) ? d : null;
}
/** Hora local de una zona → milisegundos UTC, con el cambio de hora incluido. */
export function aUtc(fecha: string, hora: string, zona: string): number {
  const base = Date.parse(`${fecha}T${hora}:00Z`);
  const des = (ms: number) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zona, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(ms)).map((q) => [q.type, Number(q.value)])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - ms; };
  return base - des(base - des(base));
}
