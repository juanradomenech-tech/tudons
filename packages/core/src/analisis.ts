import { buscarPuertos, crearRecorrido } from './recorrido';
import { distanciaM } from './geo';
import type { Puerto, Recorrido } from './tipos';
import type { Grabacion, Series } from './salida';

/** Al cambiar un cálculo se sube este número y los resúmenes guardados se rehacen solos. */
export const VERSION_CALCULO = 3;
/** Un hueco de más de 10 s sin registros es una pausa del dispositivo. */
export const PAUSA = 10;
/** Por debajo de 3 km/h se considera parado. */
export const VEL_PARADO = 3;

const ok = (x: number) => !Number.isNaN(x);
export const media = (a: number[]) => { let s = 0, n = 0; for (const x of a) if (ok(x)) { s += x; n++; } return n ? s / n : NaN; };
const maximo = (a: number[]) => { let m = NaN; for (const x of a) if (ok(x) && !(x <= m)) m = x; return m; };

/** Pasa a una muestra por segundo de grabación. Las pausas se quitan; los huecos cortos mantienen el último dato. */
export function porSegundo(t: number[], v: number[]): number[] {
  const r: number[] = [];
  for (let i = 0; i < t.length; i++) {
    const dt = i < t.length - 1 ? t[i + 1] - t[i] : 1, n = dt > PAUSA ? 1 : Math.max(1, Math.round(dt));
    for (let k = 0; k < n; k++) r.push(v[i]);
  }
  return r;
}

/** Potencia normalizada: media móvil de 30 s, elevada a la cuarta. Necesita 10 minutos. */
export function potenciaNormalizada(w1: number[]): number {
  const w = w1.map((x) => (ok(x) ? x : 0));
  if (w.length < 600) return NaN;
  let s = 0, q = 0, n = 0;
  for (let i = 0; i < w.length; i++) { s += w[i]; if (i >= 30) s -= w[i - 30]; if (i >= 29) { q += (s / 30) ** 4; n++; } }
  return (q / n) ** 0.25;
}
export const DURACIONES = [5, 15, 60, 300, 600, 1200, 3600] as const;
/** Mejor media de potencia para cada duración, en segundos. */
export function mejoresPotencias(w1: number[], e1 = w1): Record<number, number> {
  const suma = (v: number[]) => { const ac = [0]; for (const x of v) ac.push(ac[ac.length - 1] + (ok(x) ? x : 0)); return ac; };
  const corta = suma(w1), larga = e1 === w1 ? corta : suma(e1), r: Record<number, number> = {};
  for (const d of DURACIONES) { const ac = d < 60 ? corta : larga; if (w1.length < d) continue; let m = 0; for (let i = d; i < ac.length; i++) m = Math.max(m, ac[i] - ac[i - d]); r[d] = m / d; }
  return r;
}

export const LIMITES_FC = [0.6, 0.7, 0.8, 0.9];
export const LIMITES_W = [0.55, 0.75, 0.9, 1.05, 1.2, 1.5];
/** Segundos en cada zona. `ref` es la FC máxima o el FTP. Los segundos sin dato no cuentan. */
export function tiempoEnZonas(v1: number[], ref: number, limites: number[]): number[] {
  const z = new Array(limites.length + 1).fill(0);
  for (const x of v1) if (ok(x)) { let i = 0; while (i < limites.length && x >= ref * limites[i]) i++; z[i]++; }
  return z;
}

/** Cuánto sube el pulso para los mismos vatios entre la primera y la segunda mitad (%). Necesita 40 minutos con ambos datos. */
export function deriva(w1: number[], fc1: number[]): number {
  const p = w1.flatMap((w, i) => (ok(w) && ok(fc1[i]) && w > 0 ? [[w, fc1[i]]] : []));
  if (p.length < 2400) return NaN;
  const h = p.length >> 1, ef = (a: number[][]) => media(a.map((x) => x[0])) / media(a.map((x) => x[1]));
  const a = ef(p.slice(0, h)), b = ef(p.slice(h));
  return ((a - b) / a) * 100;
}

export interface PuertoSubido extends Puerto {
  seg: number; w: number; fc: number; cad: number; vel: number;
  /** Metros de subida por hora. */
  vam: number;
  ini: [number, number]; fin: [number, number];
}
/** Datos personales que hacen falta para interpretar una salida. Todos opcionales. */
export interface Ciclista { peso: number | null; fcMax: number | null; ftp: number | null; mod?: number; /** Fecha en la que quiere llegar a su pico de forma. */ pico?: { fecha: string; evento?: string; libres: number[]; horas: number | null; /** Día en que se puso, y los planes anteriores. */ desde?: string; antes?: { fecha: string; libres: number[]; horas: number | null; desde: string; hasta: string }[] } | null; /** Tests de 20 minutos a tope que ha confirmado: día, vatios y salida. */ tests?: { dia: string; w: number; id: string }[]; /** Tensión apuntada a mano: alta, baja y con qué. */ tension?: { dia: string; s: number; d: number; de: 'whoop' | 'brazo'; /** Con tensiómetro, cada medida del día y su hora: `s` y `d` son su media. */ v?: { s: number; d: number; h?: string }[] }[]; /** Cómo come y bebe en marcha. */ come?: { tol: number; bidon: number; suda: 'poco' | 'normal' | 'mucho'; bebida: boolean } }
/** FTP estimado: el 95 % de la mejor media de 20 minutos. */
export const ftpEstimado = (rs: Resumen[]) => { const m = Math.max(0, ...rs.map((r) => r.mejores[1200] ?? 0)); return m ? Math.round(m * 0.95) : null; };
/** La deriva solo dice algo si el esfuerzo fue parejo: con muchos cambios de ritmo no se muestra. */
export const derivaFiable = (r: Resumen) => !Number.isNaN(r.deriva) && r.wNorm / r.wMedia <= 1.15;

export interface Resumen {
  version: number;
  distanciaKm: number; desnivel: number | null; desnivelPropio: boolean;
  total: number; marcha: number; velMedia: number; velMax: number;
  fcMedia: number; fcMax: number; wMedia: number; wMax: number; wNorm: number; cadMedia: number; kj: number; tempMedia: number;
  mejores: Record<number, number>; deriva: number; puertos: PuertoSubido[];
}

/** Recorrido de la salida y su equivalencia con las series: a cada registro, su km sobre el recorrido. */
export function recorridoDe(s: Series): { r: Recorrido; km: number[] } | null {
  const pts: { lat: number; lon: number; ele: number | null }[] = [], km: number[] = [];
  let ac = 0, pi = -1;
  for (let i = 0; i < s.t.length; i++) {
    if (ok(s.lat[i]) && ok(s.lon[i])) {
      if (pi >= 0) ac += distanciaM(s.lat[pi], s.lon[pi], s.lat[i], s.lon[i]) / 1000;
      pi = i; pts.push({ lat: s.lat[i], lon: s.lon[i], ele: ok(s.alt[i]) ? s.alt[i] : null });
    }
    km.push(ac);
  }
  if (pts.length < 2 || ac < 0.1) return null;
  const r = crearRecorrido(pts), k = r.distanciaKm / ac;
  return { r, km: km.map((x) => x * k) };
}

export const indiceKm = (km: number[], x: number) => { let a = 0, b = km.length - 1; while (a < b) { const m = (a + b) >> 1; if (km[m] < x) a = m + 1; else b = m; } return a; };

export function resumir(g: Grabacion, s: Series): Resumen {
  const n = s.t.length, rec = recorridoDe(s);
  let marcha = 0;
  for (let i = 1; i < n; i++) { const dt = s.t[i] - s.t[i - 1]; if (dt <= PAUSA && s.vel[i] >= VEL_PARADO) marcha += dt; }
  // Sin velocidad (rodillo sin sensor) cuenta todo el tiempo grabado.
  if (!marcha) for (let i = 1; i < n; i++) { const dt = s.t[i] - s.t[i - 1]; if (dt <= PAUSA) marcha += dt; }
  const w1 = g.tiene.w ? porSegundo(s.t, s.w) : [], e1 = g.tiene.w && s.ene ? porSegundo(s.t, s.ene) : w1, fc1 = porSegundo(s.t, s.fc);
  const dist = g.propio.distanciaKm ?? s.km[n - 1];
  const puertos = !rec || !g.tiene.alt ? [] : buscarPuertos(rec.r).map((p): PuertoSubido => {
    const a = indiceKm(rec.km, p.iniKm), b = Math.max(a + 1, indiceKm(rec.km, p.finKm)), tr = (v: number[]) => v.slice(a, b + 1);
    let seg = 0; for (let i = a + 1; i <= b; i++) { const dt = s.t[i] - s.t[i - 1]; if (dt <= PAUSA) seg += dt; }
    const i0 = Math.min(rec.r.km.length - 1, Math.round((p.iniKm / rec.r.distanciaKm) * (rec.r.km.length - 1))), i1 = Math.min(rec.r.km.length - 1, Math.round((p.finKm / rec.r.distanciaKm) * (rec.r.km.length - 1)));
    return { ...p, seg, w: g.tiene.w ? media(porSegundo(tr(s.t), tr(s.ene ?? s.w))) : NaN, fc: media(porSegundo(tr(s.t), tr(s.fc))), cad: media(tr(s.cad).map((x) => (x > 0 ? x : NaN))), vel: seg ? (p.longitudKm / seg) * 3600 : NaN, vam: seg ? (p.desnivel / seg) * 3600 : NaN, ini: [rec.r.lat[i0], rec.r.lon[i0]], fin: [rec.r.lat[i1], rec.r.lon[i1]] };
  });
  return {
    version: VERSION_CALCULO, distanciaKm: dist, desnivel: g.propio.desnivel ?? (g.tiene.alt ? rec?.r.desnivelPos ?? null : null), desnivelPropio: g.propio.desnivel !== undefined,
    total: s.t[n - 1], marcha, velMedia: marcha ? (dist / marcha) * 3600 : NaN, velMax: maximo(s.vel),
    fcMedia: media(fc1), fcMax: maximo(s.fc), wMedia: e1.length ? media(e1) : NaN, wMax: maximo(s.w), wNorm: e1.length ? potenciaNormalizada(e1) : NaN,
    cadMedia: media(s.cad.map((x) => (x > 0 ? x : NaN))), kj: e1.reduce((a, x) => a + (ok(x) ? x : 0), 0) / 1000, tempMedia: media(s.temp),
    mejores: w1.length ? mejoresPotencias(w1, e1) : {}, deriva: g.tiene.w ? deriva(w1, fc1) : NaN, puertos,
  };
}

/** Segundos pedaleando o rodando con cada plato y cada piñón. */
export function usoMarchas(s: Series, marchas: { t: number; plato: number; pinon: number }[]) {
  const platos = new Map<number, number>(), pinones = new Map<number, number>(); let j = 0;
  for (let i = 1; i < s.t.length; i++) {
    while (j < marchas.length - 1 && marchas[j + 1].t <= s.t[i]) j++;
    const dt = s.t[i] - s.t[i - 1], m = marchas[j];
    if (dt > PAUSA || !(s.vel[i] >= VEL_PARADO) || m.t > s.t[i]) continue;
    platos.set(m.plato, (platos.get(m.plato) ?? 0) + dt); pinones.set(m.pinon, (pinones.get(m.pinon) ?? 0) + dt);
  }
  const orden = (x: Map<number, number>) => [...x].sort((a, b) => a[0] - b[0]).map(([dientes, seg]) => ({ dientes, seg }));
  return { platos: orden(platos), pinones: orden(pinones) };
}

/** Intensidad = normalizada / FTP. Carga = 100 por cada hora al FTP. */
export function carga(wNorm: number, ftp: number, seg: number) { const i = wNorm / ftp; return { intensidad: i, carga: (seg / 3600) * i * i * 100 }; }

/** Es el mismo puerto si empieza y acaba en el mismo sitio (300 m) y mide casi igual. */
export function mismoPuerto(a: PuertoSubido, b: PuertoSubido): boolean {
  return distanciaM(...a.ini, ...b.ini) < 300 && distanciaM(...a.fin, ...b.fin) < 300 && Math.abs(a.longitudKm - b.longitudKm) / a.longitudKm < 0.12;
}
