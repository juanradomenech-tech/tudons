import { claveTramo, consultaRuta, consultaTramo, leerRuta, leerTramo, type Coord, type Hito, type Via } from '@tudons/core';
/** Servidores públicos, gratis y sin clave, para un uso moderado. Con muchos usuarios habrá que montar uno propio y cambiar estas direcciones. */
const VALHALLA = 'https://valhalla1.openstreetmap.de/route', BROUTER = 'https://brouter.de/brouter', NOMINATIM = 'https://nominatim.openstreetmap.org/search', POR_CONSULTA = 20;
export type FalloTramo = 'lejos' | 'red';
export class ErrorTramo extends Error { constructor(public que: FalloTramo, public i: number) { super(que); } }
const hechos = new Map<string, Coord[]>();
export const tramoHecho = (a: Hito, b: Hito, v: Via) => hechos.get(claveTramo(a, b, v)) ?? null;
const hecho = (l: Hito[], i: number, v: Via) => hechos.has(claveTramo(l[i], l[i + 1], v));

/** Reserva, tramo a tramo. */
async function conBrouter(a: Hito, b: Hito, v: Via, i: number) {
  let r: Response; try { r = await fetch(`${BROUTER}?${consultaTramo(a, b, v)}`, { signal: AbortSignal.timeout(15_000) }); } catch { throw new ErrorTramo('red', i); }
  if (!r.ok) throw new ErrorTramo('red', i); const l = leerTramo(await r.json().catch(() => null)); if (!l) throw new ErrorTramo('lejos', i); hechos.set(claveTramo(a, b, v), l);
}
async function conValhalla(l: Hito[], v: Via): Promise<'bien' | 'lejos' | 'red'> {
  try {
    const r = await fetch(VALHALLA, { method: 'POST', body: consultaRuta(l, v), signal: AbortSignal.timeout(8000) }); if (r.status === 400) return 'lejos'; if (!r.ok) return 'red';
    const t = leerRuta(await r.json(), l.length - 1); if (!t) return 'red'; t.forEach((c, i) => hechos.set(claveTramo(l[i], l[i + 1], v), c)); return 'bien';
  } catch { return 'red'; }
}
let cola: Promise<unknown> = Promise.resolve();
/** Calcula lo que falte del recorrido. Va en fila: al tocar deprisa, lo que ya está de camino no se pide otra vez. */
export function calcular(l: Hito[], v: Via, sigue: () => boolean): Promise<void> {
  const p = cola.then(async () => {
    for (let i = 0; i < l.length - 1; ) {
      if (!sigue()) return; if (hecho(l, i, v)) { i++; continue; }
      let f = i + 1; while (f < l.length - 1 && f - i < POR_CONSULTA - 1 && !hecho(l, f, v)) f++;
      const trozo = l.slice(i, f + 1), q = await conValhalla(trozo, v);
      // Si varios tramos juntos no salen, se mira cuál es el que falla.
      if (q !== 'bien') for (let k = i; k < f; k++) { if (hecho(l, k, v)) continue; const uno = q === 'lejos' && trozo.length > 2 ? await conValhalla([l[k], l[k + 1]], v) : q; if (uno === 'lejos') throw new ErrorTramo('lejos', k); if (uno === 'red') await conBrouter(l[k], l[k + 1], v, k); }
      i = f;
    }
  });
  cola = p.catch(() => {}); return p;
}
export interface Sitio { id: string; nombre: string; donde: string; lat: number; lon: number }
/** Busca solo al pulsar el botón: el servidor de OpenStreetMap no admite buscar mientras se escribe. */
export async function buscarSitio(q: string): Promise<Sitio[]> {
  const r = await fetch(`${NOMINATIM}?${new URLSearchParams({ format: 'jsonv2', limit: '4', 'accept-language': 'es', q })}`, { signal: AbortSignal.timeout(12_000) }); if (!r.ok) throw new Error('red');
  return ((await r.json()) as { place_id: number; name?: string; display_name: string; lat: string; lon: string }[]).map((x) => { const p = x.display_name.split(', '); return { id: String(x.place_id), nombre: x.name || p[0], donde: p.slice(1, 4).join(', '), lat: Number(x.lat), lon: Number(x.lon) }; });
}
