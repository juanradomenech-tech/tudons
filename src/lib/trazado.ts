import { claveTramo, consultaTramo, leerTramo, type Coord, type Hito, type Via } from '@tudons/core';
/** Servidor público de BRouter: gratis y sin clave, para un uso moderado. Con muchos usuarios habrá que montar uno propio y cambiar esta dirección. */
const BROUTER = 'https://brouter.de/brouter', NOMINATIM = 'https://nominatim.openstreetmap.org/search';
export type FalloTramo = 'lejos' | 'red';
const hechos = new Map<string, Coord[]>(), enCurso = new Map<string, Promise<Coord[]>>();
export const tramoHecho = (a: Hito, b: Hito, v: Via) => hechos.get(claveTramo(a, b, v)) ?? null;
/** Pide un tramo. «lejos»: no encuentra camino a tiempo; con puntos intermedios suele salir. */
export async function pedirTramo(a: Hito, b: Hito, v: Via): Promise<Coord[]> {
  // Al tocar deprisa se vuelve a pedir lo que falta: un tramo que ya viene de camino no se pide otra vez.
  const k = claveTramo(a, b, v), ya = hechos.get(k) ?? enCurso.get(k); if (ya) return ya;
  const p = traer(a, b, v).finally(() => enCurso.delete(k)); enCurso.set(k, p); return p;
}
async function traer(a: Hito, b: Hito, v: Via): Promise<Coord[]> {
  let r: Response;
  try { r = await fetch(`${BROUTER}?${consultaTramo(a, b, v)}`, { signal: AbortSignal.timeout(15_000) }); } catch { throw new Error('red'); }
  if (!r.ok) throw new Error(r.status === 400 || r.status === 404 ? 'lejos' : 'red');
  const l = leerTramo(await r.json().catch(() => null)); if (!l) throw new Error('lejos'); hechos.set(claveTramo(a, b, v), l); return l;
}
export interface Sitio { id: string; nombre: string; donde: string; lat: number; lon: number }
/** Busca solo al pulsar el botón: el servidor de OpenStreetMap no admite buscar mientras se escribe. */
export async function buscarSitio(q: string): Promise<Sitio[]> {
  const r = await fetch(`${NOMINATIM}?${new URLSearchParams({ format: 'jsonv2', limit: '4', 'accept-language': 'es', q })}`, { signal: AbortSignal.timeout(12_000) }); if (!r.ok) throw new Error('red');
  return ((await r.json()) as { place_id: number; name?: string; display_name: string; lat: string; lon: string }[]).map((x) => { const p = x.display_name.split(', '); return { id: String(x.place_id), nombre: x.name || p[0], donde: p.slice(1, 4).join(', '), lat: Number(x.lat), lon: Number(x.lon) }; });
}
