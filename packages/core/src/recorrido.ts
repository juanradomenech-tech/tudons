import { distanciaM } from './geo';
import type { Categoria, PuntoGeo, Puerto, Recorrido } from './tipos';

const PASO_M = 20;
/** Media de altitud a ±60 m: quita el ruido del GPS sin aplanar los puertos. */
const SUAVIZADO = 3;
/** Subidas o bajadas menores de 4 m no cuentan como desnivel. */
const UMBRAL_DESNIVEL = 4;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function crearRecorrido(puntos: PuntoGeo[]): Recorrido {
  const p = puntos.filter((x, i) => i === 0 || x.lat !== puntos[i - 1].lat || x.lon !== puntos[i - 1].lon);
  if (p.length < 2) throw new Error('recorrido-vacio');

  const acum = [0];
  for (let i = 1; i < p.length; i++) acum.push(acum[i - 1] + distanciaM(p[i - 1].lat, p[i - 1].lon, p[i].lat, p[i].lon));
  const total = acum[acum.length - 1];

  // Altitud: se rellenan huecos sueltos; si falta en más de la mitad, se da por ausente.
  const conAlt = p.filter((x) => x.ele !== null).length;
  const tieneAlt = conAlt >= p.length / 2 && p.some((x) => x.ele !== null && x.ele !== p.find((y) => y.ele !== null)!.ele);
  const alt: number[] = [];
  if (tieneAlt) {
    const idx = p.flatMap((x, i) => (x.ele !== null ? [i] : []));
    let k = 0;
    for (let i = 0; i < p.length; i++) {
      while (k < idx.length - 1 && idx[k + 1] <= i) k++;
      const a = idx[k], b = idx[Math.min(k + 1, idx.length - 1)];
      if (i <= a || a === b) alt.push(p[a].ele!);
      else alt.push(lerp(p[a].ele!, p[b].ele!, (acum[i] - acum[a]) / (acum[b] - acum[a] || 1)));
    }
  }

  const n = Math.max(1, Math.round(total / PASO_M));
  const km: number[] = [], lat: number[] = [], lon: number[] = [], bruta: number[] = [];
  let j = 0;
  for (let i = 0; i <= n; i++) {
    const m = (total * i) / n;
    while (j < p.length - 2 && acum[j + 1] < m) j++;
    const t = (m - acum[j]) / (acum[j + 1] - acum[j] || 1);
    km.push(m / 1000);
    lat.push(lerp(p[j].lat, p[j + 1].lat, t));
    lon.push(lerp(p[j].lon, p[j + 1].lon, t));
    if (tieneAlt) bruta.push(lerp(alt[j], alt[j + 1], t));
  }
  const ele = bruta.map((_, i) => {
    const r = Math.min(SUAVIZADO, i, bruta.length - 1 - i);
    let s = 0;
    for (let q = i - r; q <= i + r; q++) s += bruta[q];
    return s / (2 * r + 1);
  });

  const d = ele.length ? desnivel(ele) : null;
  return {
    km, lat, lon, ele,
    distanciaKm: total / 1000,
    desnivelPos: d ? Math.round(d.pos) : null,
    desnivelNeg: d ? Math.round(d.neg) : null,
    esBucle: distanciaM(lat[0], lon[0], lat[lat.length - 1], lon[lon.length - 1]) < 500,
  };
}

/** Desnivel acumulado: solo suma cuando el cambio de sentido supera el umbral. */
function desnivel(ele: number[]) {
  let pos = 0, neg = 0, ref = ele[0], ext = ele[0], sentido = 0;
  for (const z of ele) {
    if (sentido >= 0 && z > ext) ext = z;
    else if (sentido <= 0 && z < ext) ext = z;
    if (sentido === 0) {
      if (Math.abs(z - ref) >= UMBRAL_DESNIVEL) { sentido = z > ref ? 1 : -1; ext = z; }
    } else if (sentido > 0 && ext - z >= UMBRAL_DESNIVEL) { pos += ext - ref; ref = ext; ext = z; sentido = -1; }
    else if (sentido < 0 && z - ext >= UMBRAL_DESNIVEL) { neg += ref - ext; ref = ext; ext = z; sentido = 1; }
  }
  if (sentido > 0) pos += ext - ref;
  if (sentido < 0) neg += ref - ext;
  return { pos, neg };
}

function indice(r: Recorrido, km: number): { i: number; t: number } {
  const n = r.km.length - 1;
  const x = Math.max(0, Math.min(n, (km / r.distanciaKm) * n));
  const i = Math.min(n - 1, Math.floor(x));
  return { i, t: x - i };
}

export function enKm(r: Recorrido, km: number): { lat: number; lon: number; ele: number | null } {
  const { i, t } = indice(r, km);
  return { lat: lerp(r.lat[i], r.lat[i + 1], t), lon: lerp(r.lon[i], r.lon[i + 1], t), ele: r.ele.length ? lerp(r.ele[i], r.ele[i + 1], t) : null };
}

/** Pendiente media en % alrededor de un km (ventana de 200 m). */
export function pendienteEn(r: Recorrido, km: number, ventanaKm = 0.2): number | null {
  if (!r.ele.length) return null;
  const a = Math.max(0, km - ventanaKm / 2), b = Math.min(r.distanciaKm, km + ventanaKm / 2);
  if (b - a < 0.02) return 0;
  return ((enKm(r, b).ele! - enKm(r, a).ele!) / ((b - a) * 1000)) * 100;
}

export function categoriaDe(longitudKm: number, pendiente: number): Categoria {
  const pts = longitudKm * 1000 * pendiente;
  return pts >= 80000 ? 'HC' : pts >= 64000 ? '1' : pts >= 32000 ? '2' : pts >= 16000 ? '3' : pts >= 8000 ? '4' : null;
}

/**
 * Busca puertos: acumula lo que la subida supera al 2 % y cierra el puerto cuando,
 * desde lo más alto, se pierde demasiado. Así un descansillo no parte un puerto en dos.
 */
export function buscarPuertos(r: Recorrido): Puerto[] {
  if (!r.ele.length) return [];
  const BASE = 0.02, res: Puerto[] = [], n = r.km.length;
  let ini = 0, s = 0, max = 0, iMax = 0, i = 1;

  const cerrar = () => {
    const longitudKm = r.km[iMax] - r.km[ini], sube = r.ele[iMax] - r.ele[ini];
    const media = longitudKm > 0 ? (sube / (longitudKm * 1000)) * 100 : 0;
    if (longitudKm >= 0.8 && sube >= 40 && media >= 3) {
      let pm = 0;
      for (let k = r.km[ini] + 0.1; k <= r.km[iMax] - 0.1; k += 0.05) pm = Math.max(pm, pendienteEn(r, k)!);
      res.push({
        iniKm: r.km[ini], finKm: r.km[iMax], longitudKm, desnivel: Math.round(sube), pendienteMedia: media,
        pendienteMax: Math.max(pm, media), altitud: Math.round(r.ele[iMax]), categoria: categoriaDe(longitudKm, media),
      });
    }
  };

  while (i < n) {
    s += r.ele[i] - r.ele[i - 1] - BASE * (r.km[i] - r.km[i - 1]) * 1000;
    if (s > max) { max = s; iMax = i; }
    if (s <= 0) { if (max > 0) { cerrar(); i = iMax + 1; ini = iMax; } else ini = i; s = 0; max = 0; iMax = ini; i++; continue; }
    if (max - s > Math.max(25, max * 0.25)) { cerrar(); ini = iMax; i = iMax + 1; s = 0; max = 0; continue; }
    i++;
  }
  if (max > 0) cerrar();
  return res;
}
