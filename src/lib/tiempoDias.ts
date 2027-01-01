import { diaLocal } from './formato';
import { entreHoras, type Cielo, type Hora } from './meteo';
/** La previsión de donde está, repartida por días. MET Norway da cada hora unos dos días y medio, y después cada seis horas. */
export interface DiaTiempo { dia: string; l: Hora[]; min: number; max: number; cielo: Cielo; mm: number; viento: number; de: number; /** Horas entre un dato y el siguiente. */ cada: number }
const H = 36e5, PEOR: Cielo[] = ['tormenta', 'nieve', 'lluvia'], hora = (t: number) => new Date(t).getHours();
/** De 6 a 22 h; hoy, desde este momento hasta medianoche. Un día con menos de dos datos no se enseña. */
export function porDias(l: Hora[], ahora: number): DiaTiempo[] {
  const hoy = diaLocal(ahora / 1000), g = new Map<string, Hora[]>();
  const ya = entreHoras(l, ahora), media = new Date(`${hoy}T00:00`), fin = media.setDate(media.getDate() + 1), ult = entreHoras(l, fin); if (ya) g.set(hoy, [ya]);
  for (const x of l) { if (x.t <= ahora) continue; const d = diaLocal(x.t / 1000); if (d !== hoy && (hora(x.t) < 6 || hora(x.t) > 22)) continue; g.set(d, [...(g.get(d) ?? []), x]); }
  const h0 = g.get(hoy); if (h0 && ult && fin > ahora) h0.push({ ...ult, t: fin });
  return [...g].filter(([, q]) => q.length > 1).map(([dia, q]) => {
    const luz = q.filter((x) => hora(x.t) >= 8 && hora(x.t) <= 20), c = luz.length ? luz : q, n = new Map<Cielo, number>(), v = q.reduce((a, x) => (x.viento > a.viento ? x : a)), cada = Math.max(1, Math.round((q[q.length - 1].t - q[0].t) / (q.length - 1) / H)), ts = q.map((x) => x.temp);
    for (const x of c) n.set(x.cielo, (n.get(x.cielo) ?? 0) + 1);
    const cielo = PEOR.find((k) => (n.get(k) ?? 0) >= Math.max(1, c.length / 5)) ?? [...n].sort((a, b) => b[1] - a[1])[0][0], mm = q.reduce((a, x, i) => a + x.mm * ((q[i + 1]?.t ?? (dia === hoy ? x.t : x.t + cada * H)) - x.t) / H, 0);
    return { dia, l: q, min: Math.min(...ts), max: Math.max(...ts), cielo, mm, viento: v.viento, de: v.de, cada };
  });
}
const K = 'tudons-ubica', VALE = 3 * H;
export interface Aqui { lat: number; lon: number; ele: null }
interface Guardado { lat: number; lon: number; t: number }
const lee = (): Guardado | null => { try { return JSON.parse(localStorage.getItem(K) ?? 'null') as Guardado | null; } catch { return null; } };
/** La última que dio, si es de hace menos de tres horas: así el navegador no vuelve a preguntar en cada visita. */
export const ultima = (ahora = Date.now()): Aqui | null => { const g = lee(); return g && ahora - g.t < VALE ? { lat: g.lat, lon: g.lon, ele: null } : null; };
/** ¿Se puede pedir sin sorprender? Solo si ya dijo que sí aquí o en el navegador. */
export async function permitida(): Promise<boolean> { if (!('geolocation' in navigator)) return false; try { const p = await navigator.permissions.query({ name: 'geolocation' }); if (p.state !== 'prompt') return p.state === 'granted'; } catch { /* sin esa consulta */ } return !!lee(); }
/** Redondeada a un kilómetro: para el tiempo sobra, y es lo único que se guarda (en el aparato) y se envía. */
export const ubica = (): Promise<Aqui> => new Promise((si, no) => { if (!('geolocation' in navigator)) return no(new Error('no')); navigator.geolocation.getCurrentPosition(({ coords: c }) => { const x = { lat: Number(c.latitude.toFixed(2)), lon: Number(c.longitude.toFixed(2)) }; try { localStorage.setItem(K, JSON.stringify({ ...x, t: Date.now() })); } catch { /* sin espacio */ } si({ ...x, ele: null }); }, (e) => no(new Error(e.code === 1 ? 'denegado' : 'falla')), { maximumAge: 18e5, timeout: 15e3 }); });
