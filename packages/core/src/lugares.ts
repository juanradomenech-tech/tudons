import { distanciaM, proyectarEnSegmento } from './geo';
import type { PuntoRecorrido, Recorrido, TipoPunto } from './tipos';

/** Pueblos, puertos, fuentes, gasolineras, cafeterías y bares de OpenStreetMap junto al recorrido. */
export type ClaseLugar = 'pueblo' | 'puerto' | 'fuente' | 'gasolinera' | 'cafeteria' | 'bar';
export interface Lugar { id: string; clase: ClaseLugar; nombre: string; km: number; tipo: TipoPunto; ele?: number; vuelta?: number; sitio?: string; aKm?: number }
/** Lo dibujado como edificio no trae posición propia, sino su centro. */
export interface NodoOsm { id: number; type?: string; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> }
/** Metros desde la carretera al punto del mapa. El de un pueblo está en su centro, no en la travesía. */
const RADIO: Record<string, number> = { city: 1500, town: 900, village: 600, hamlet: 300, puerto: 120, fuente: 50, gasolinera: 120, cafeteria: 80, bar: 80 };
/** En un pueblo puede haber veinte bares seguidos: de cada clase se proponen los más cercanos a la ruta en cada par de kilómetros. */
const MUCHOS = 3, CADA = 2;

/** Pide solo lo que está cerca del trazado, con el trazado simplificado para que la consulta sea corta. */
export function consultaLugares(r: Recorrido): string {
  const n = Math.min(200, Math.max(2, Math.ceil(r.distanciaKm / 0.3))), u = r.km.length - 1;
  const l = Array.from({ length: n + 1 }, (_, i) => { const k = Math.round((i / n) * u); return `${r.lat[k].toFixed(4)},${r.lon[k].toFixed(4)}`; }).join(',');
  return `[out:json][timeout:25];(node[place~"^(city|town|village|hamlet)$"][name](around:8000,${l});node[mountain_pass=yes][name](around:500,${l});node[natural=saddle][name](around:500,${l});node[amenity=drinking_water](around:500,${l});nwr[amenity~"^(fuel|cafe|bar|pub)$"](around:300,${l}););out center;`;
}

/** Cada vez que el recorrido pasa junto a un lugar: en una ruta de ida y vuelta, dos. */
export function cruces(r: Recorrido, lat: number, lon: number, radioM: number): number[] { return pasa(r, lat, lon, radioM).map((x) => x.km); }
function pasa(r: Recorrido, lat: number, lon: number, radioM: number): { km: number; d: number }[] {
  const res: { km: number; d: number }[] = []; let mejor: { km: number; d: number } | null = null, ultimo = -Infinity;
  for (let i = 0; i < r.km.length - 1; i++) {
    const { t, d } = proyectarEnSegmento(lat, lon, r.lat[i], r.lon[i], r.lat[i + 1], r.lon[i + 1]); if (d > radioM) continue;
    const km = r.km[i] + (r.km[i + 1] - r.km[i]) * t;
    // Más de 1 km sin estar cerca: es otro paso. Una travesía larga sigue siendo el mismo.
    if (mejor && km - ultimo > 1) { res.push(mejor); mejor = null; }
    ultimo = km; if (!mejor || d < mejor.d) mejor = { km, d };
  }
  if (mejor) res.push(mejor); return res;
}

const TIPO: Record<ClaseLugar, TipoPunto> = { pueblo: 'otro', puerto: 'otro', fuente: 'fuente', gasolinera: 'gasolinera', cafeteria: 'bar', bar: 'bar' };
const plano = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const claseDe = (g: Record<string, string>): ClaseLugar | null => (g.place ? 'pueblo' : g.mountain_pass === 'yes' || g.natural === 'saddle' ? 'puerto' : g.amenity === 'drinking_water' ? 'fuente' : g.amenity === 'fuel' ? 'gasolinera' : g.amenity === 'cafe' ? 'cafeteria' : g.amenity === 'bar' || g.amenity === 'pub' ? 'bar' : null);
const nombreDe = (g: Record<string, string>, clase: ClaseLugar) => (g.name ?? (clase === 'fuente' ? 'Fuente' : clase === 'cafeteria' ? 'Cafetería' : clase === 'bar' ? 'Bar' : g.brand ?? 'Gasolinera')).slice(0, 48);
/** La localidad de un bar, una gasolinera o una fuente: la de su dirección o, si no la trae, la más cercana del mapa. Una aldea solo cuenta si está dentro. */
export function localidad(q: NodoOsm, nodos: NodoOsm[]): { sitio?: string; aKm?: number } {
  const lat = q.lat ?? q.center?.lat, lon = q.lon ?? q.center?.lon; if (lat === undefined || lon === undefined) return {}; let m: { n: string; d: number; dentro: boolean } | null = null;
  for (const x of nodos) { const g = x.tags; if (!g?.place || !g.name || x.lat === undefined || x.lon === undefined) continue; const d = distanciaM(lat, lon, x.lat, x.lon), dentro = d <= RADIO[g.place]; if (g.place === 'hamlet' && !dentro) continue; if (!m || d < m.d) m = { n: g.name.slice(0, 48), d, dentro }; }
  const suya = q.tags?.['addr:city']; if (suya && (!m || !m.dentro)) return { sitio: suya.slice(0, 48) }; if (!m || m.d > 12000) return {}; return m.dentro ? { sitio: m.n } : { sitio: m.n, aKm: Math.max(0.5, Math.round(m.d / 100) / 10) };
}
/** Hasta el 29-12-2026, los bares, gasolineras y fuentes del mapa se ponían como avituallamiento: aquí recuperan su tipo. Y a los que no dicen dónde están, se les pone la localidad. Devuelve null si no hay nada que cambiar. */
export function retipar(r: Recorrido, nodos: NodoOsm[], puestos: PuntoRecorrido[]): PuntoRecorrido[] | null {
  let n = 0; const l = puestos.map((p) => { if (p.tipo !== 'avituallamiento' && (p.sitio || !['bar', 'gasolinera', 'fuente'].includes(p.tipo))) return p; const x = nodos.find((q) => { const c = claseDe(q.tags ?? {}), lat = q.lat ?? q.center?.lat, lon = q.lon ?? q.center?.lon; return c && TIPO[c] !== 'otro' && lat !== undefined && lon !== undefined && plano(p.nombre).replace(/ \(\d+\.º paso\)$/, '') === plano(nombreDe(q.tags ?? {}, c)) && cruces(r, lat, lon, 400).some((k) => Math.abs(k - p.km) < 0.4); }); if (!x) return p; const tipo = p.tipo === 'avituallamiento' ? TIPO[claseDe(x.tags!)!] : p.tipo, lo = p.sitio ? {} : localidad(x, nodos); if (tipo === p.tipo && !lo.sitio) return p; n++; return { ...p, tipo, ...lo }; }); return n ? l : null;
}
export function lugaresDe(r: Recorrido, nodos: NodoOsm[], puestos: PuntoRecorrido[]): Lugar[] {
  const res: Lugar[] = [], lejos = new Map<string, number>();
  for (const x of nodos) {
    const g = x.tags ?? {}, clase = claseDe(g), lat = x.lat ?? x.center?.lat, lon = x.lon ?? x.center?.lon; if (!clase || lat === undefined || lon === undefined) continue;
    const base = nombreDe(g, clase), ele = Number(g.ele), kms = pasa(r, lat, lon, RADIO[clase === 'pueblo' ? g.place : clase] ?? 300);
    kms.forEach(({ km, d }, i) => {
      if (km < 0.5 || km > r.distanciaKm - 0.5) return; // la salida y la meta ya están
      if (puestos.some((p) => (Math.abs(p.km - km) < 2 && plano(p.nombre).startsWith(plano(base))) || (clase === 'fuente' && Math.abs(p.km - km) < 0.1))) return;
      if (clase !== 'bar' && clase !== 'cafeteria' && res.some((y) => y.clase === clase && Math.abs(y.km - km) < 0.15)) return;
      const id = `${x.type?.[0] ?? 'n'}${x.id}-${i}`; lejos.set(id, d);
      res.push({ id, clase, nombre: base, km: Math.round(km * 10) / 10, tipo: TIPO[clase], ...(TIPO[clase] === 'otro' ? {} : localidad(x, nodos)), ...(clase === 'puerto' && ele > 0 ? { ele } : {}), ...(i ? { vuelta: i + 1 } : {}) });
    });
  }
  const van = new Map<string, number>(), quedan = new Set([...res].sort((a, b) => lejos.get(a.id)! - lejos.get(b.id)!).filter((x) => { if (x.clase !== 'bar' && x.clase !== 'cafeteria') return true; const k = `${x.clase}${Math.floor(x.km / CADA)}`, n = van.get(k) ?? 0; van.set(k, n + 1); return n < MUCHOS; }));
  return res.filter((x) => quedan.has(x)).sort((a, b) => a.km - b.km);
}
