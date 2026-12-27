import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { gunzipSync, unzipSync } from 'fflate';
import { decodificarFit, type MensajeFit } from './fit';
import { distanciaM } from './geo';
import { ErrorSalida, type Actividad, type Extra, type Series } from './salida';

const num = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? x : typeof x === 'string' && x.trim() !== '' && Number.isFinite(Number(x)) ? Number(x) : NaN);
const algo = (a: number[]) => a.some((x) => !Number.isNaN(x));
const lista = <T,>(x: T | T[] | undefined): T[] => (x === undefined || x === null ? [] : Array.isArray(x) ? x : [x]);
const vacias = (): Series => ({ t: [], lat: [], lon: [], alt: [], km: [], vel: [], fc: [], w: [], cad: [], temp: [] });

/** Completa kilómetros y velocidad cuando el archivo no los trae. */
function completar(s: Series): Series {
  const n = s.t.length;
  if (!algo(s.km)) {
    let ac = 0, pi = -1;
    for (let i = 0; i < n; i++) {
      if (!Number.isNaN(s.lat[i])) { if (pi >= 0) ac += distanciaM(s.lat[pi], s.lon[pi], s.lat[i], s.lon[i]) / 1000; pi = i; }
      s.km[i] = pi >= 0 ? ac : NaN;
    }
  }
  // La distancia no puede faltar ni retroceder.
  let k = 0; for (let i = 0; i < n; i++) { k = Number.isNaN(s.km[i]) ? k : Math.max(k, s.km[i]); s.km[i] = k; }
  if (!algo(s.vel)) for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), dt = s.t[b] - s.t[a]; s.vel[i] = dt > 0 ? ((s.km[b] - s.km[a]) / dt) * 3600 : 0; }
  return s;
}
function cerrar(s: Series, datos: Pick<Actividad['grabacion'], 'inicio' | 'formato' | 'archivo' | 'marca' | 'dispositivo' | 'deporte' | 'nombre' | 'propio' | 'ajustes' | 'extra'>): Actividad {
  if (datos.deporte && /run|walk|hik|swim/i.test(datos.deporte)) throw new ErrorSalida('otro-deporte');
  if (s.t.length < 10) throw new ErrorSalida('sin-datos');
  return { series: completar(s), grabacion: { ...datos, duracion: s.t[s.t.length - 1], tiene: { gps: algo(s.lat), alt: algo(s.alt), fc: algo(s.fc), w: algo(s.w), cad: algo(s.cad) } } };
}

const palabra = (x: unknown) => { const t = String(x ?? '').replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/_/g, ' ').trim(); return t && t !== '0' && !/^\d+$/.test(t) ? t[0].toUpperCase() + t.slice(1) : null; };

/** Vatios entre registros según la energía acumulada. Si no cuadra con los instantáneos (contador reiniciado), no se usa. */
function energia(s: Series, acum: number[]): number[] | undefined {
  if (!algo(acum)) return undefined;
  let a = 0, b = 0;
  const r = s.w.map((w, i) => {
    const dt = i ? s.t[i] - s.t[i - 1] : 0, d = i ? acum[i] - acum[i - 1] : NaN, v = dt > 0 && dt <= 10 && d >= 0 && d < 1e5 ? d / dt : w;
    if (!Number.isNaN(w) && !Number.isNaN(v)) { a += w; b += v; }
    return v;
  });
  return a > 0 && Math.abs(b / a - 1) <= 0.15 ? r : undefined;
}
const MARCAS: Record<number, string> = { 1: 'Garmin', 23: 'Suunto', 32: 'Wahoo', 70: 'Sigma', 115: 'iGPSPORT', 123: 'Polar', 260: 'Zwift', 265: 'Strava', 267: 'Bryton', 268: 'SRAM', 289: 'Hammerhead', 294: 'COROS', 305: 'WHOOP' };
const GARMIN: Record<number, string> = { 2067: 'Edge 520', 2530: 'Edge 820', 2713: 'Edge 1030', 3112: 'Edge 520 Plus', 3570: 'Edge 1030 Plus', 4169: 'Edge Explore 2', 4633: 'Edge 550', 4634: 'Edge 850', 3121: 'Edge 530', 3122: 'Edge 830', 3843: 'Edge 1040', 4061: 'Edge 540', 4062: 'Edge 840', 4440: 'Edge 1050' };
const DEPORTES: Record<number, string> = { 1: 'running', 2: 'cycling', 5: 'swimming', 11: 'walking', 17: 'hiking' };
const SEMI = 180 / 2 ** 31;

export function leerFit(bytes: Uint8Array, archivo: string): Actividad {
  let m: MensajeFit[];
  try { m = decodificarFit(bytes); } catch { throw new ErrorSalida('dañado'); }
  const rec = m.filter((x) => x.tipo === 20 && x.c[253] !== undefined).sort((a, b) => num(a.c[253]) - num(b.c[253]));
  if (!rec.length) throw new ErrorSalida('sin-datos');
  const EPOCA = 631065600, inicio = num(rec[0].c[253]) + EPOCA, s = vacias(), acum: number[] = [];
  for (const { c } of rec) {
    const t = num(c[253]) + EPOCA - inicio;
    if (s.t.length && t <= s.t[s.t.length - 1]) continue; // registros repetidos en el mismo segundo
    const la = num(c[0]) * SEMI, lo = num(c[1]) * SEMI, ok = Math.abs(la) <= 90 && Math.abs(lo) <= 180 && !(la === 0 && lo === 0);
    s.t.push(t); s.lat.push(ok ? la : NaN); s.lon.push(ok ? lo : NaN);
    s.alt.push(num(c[78] ?? c[2]) / 5 - 500); s.km.push(num(c[5]) / 100000); s.vel.push((num(c[73] ?? c[6]) / 1000) * 3.6);
    const fc = num(c[3]); s.fc.push(fc > 25 ? fc : NaN); // 0 = sensor sin señal
    s.w.push(num(c[7])); acum.push(num(c[29])); s.cad.push(num(c[4])); s.temp.push(num(c[13]));
  }
  s.ene = energia(s, acum);
  const med = (f: (c: MensajeFit['c']) => number) => { let a = 0, n = 0; for (const { c } of rec) { const v = f(c); if (!Number.isNaN(v)) { a += v; n++; } } return n ? a / n : undefined; };
  const ses = m.filter((x) => x.tipo === 18), id = m.find((x) => x.tipo === 0)?.c ?? {}, suma = (k: number) => { const v = ses.map((x) => num(x.c[k])).filter((x) => !Number.isNaN(x)); return v.length ? v.reduce((a, b) => a + b, 0) : undefined; };
  const z = m.find((x) => x.tipo === 7)?.c ?? {}, u = m.find((x) => x.tipo === 3)?.c ?? {}, entre = (x: number, a: number, b: number) => (x >= a && x <= b ? x : undefined);
  const ajustes = { ftp: entre(num(z[3]), 50, 600), fcMax: entre(num(z[1] ?? u[10] ?? u[11]), 120, 230), peso: entre(num(u[4]) / 10, 30, 200) };
  // Sucesos 42 (plato) y 43 (piñón): los cuatro bytes son nº de piñón, dientes del piñón, nº de plato y dientes del plato.
  const marchas = m.filter((x) => x.tipo === 21 && (x.c[0] === 42 || x.c[0] === 43) && typeof x.c[3] === 'number').map(({ c }) => { const v = c[3] as number; return { t: Math.max(0, num(c[253]) + EPOCA - inicio), plato: (v >>> 24) & 255, pinon: (v >>> 8) & 255 }; }).filter((x) => x.pinon >= 7 && x.pinon <= 60 && x.plato >= 15 && x.plato <= 70).sort((a, b) => a.t - b.t);
  const bat = m.filter((x) => x.tipo === 104).map((x) => num(x.c[2])).filter((x) => x >= 0 && x <= 100), temps = s.temp.filter((x) => !Number.isNaN(x));
  const extra: Extra = {
    kcal: suma(11) || undefined, bajada: suma(23), cambiosPlato: suma(107), cambiosPinon: suma(108), ...(marchas.length ? { marchas } : {}), ...(bat.length > 1 ? { bateria: [bat[0], bat[bat.length - 1]] } : {}),
    ...(temps.length ? { tempMin: temps.reduce((a, b) => Math.min(a, b)), tempMax: temps.reduce((a, b) => Math.max(a, b)) } : {}),
    respiracion: med((c) => (c[108] !== undefined ? num(c[108]) / 100 : num(c[99]))),
    // El bit alto dice que el porcentaje es el de la pierna derecha.
    pedalDerecha: med((c) => { const v = num(c[30]); return v >= 128 && num(c[7]) > 0 ? v - 128 : NaN; }),
    eficacia: med((c) => { const a = num(c[43]) / 2, b = num(c[44]) / 2; return Number.isNaN(a) ? b : Number.isNaN(b) ? a : (a + b) / 2; }), suavidad: med((c) => { const a = num(c[45]) / 2, b = num(c[46]) / 2; return c[47] !== undefined ? num(c[47]) / 2 : Number.isNaN(a) ? b : Number.isNaN(b) ? a : (a + b) / 2; }),
  };
  const dist = suma(9), sube = suma(22), marca = MARCAS[num(id[1])] ?? null;
  return cerrar(s, {
    inicio, formato: 'fit', archivo, marca, dispositivo: palabra(id[8]) ?? (marca === 'Garmin' ? GARMIN[num(id[2])] ?? null : null), deporte: DEPORTES[num(ses[0]?.c[5])] ?? null, nombre: null, ajustes, extra,
    propio: { ...(dist ? { distanciaKm: dist / 100000 } : {}), ...(sube !== undefined ? { desnivel: sube } : {}) },
  });
}

export function leerGpxSalida(xml: string, archivo: string): Actividad {
  const texto = xml.replace(/^\uFEFF/, '').trim();
  if (XMLValidator.validate(texto) !== true) throw new ErrorSalida('dañado');
  const g = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', parseTagValue: false, removeNSPrefix: true }).parse(texto).gpx;
  if (!g) throw new ErrorSalida('formato');
  const pts = lista<any>(g.trk).flatMap((t) => lista<any>(t?.trkseg)).flatMap((x) => lista<any>(x?.trkpt));
  if (pts.length < 10) throw new ErrorSalida('sin-datos');
  const conHora = pts.map((p) => ({ p, h: Date.parse(p.time) / 1000 })).filter((x) => Number.isFinite(x.h)).sort((a, b) => a.h - b.h);
  if (conHora.length < 10) throw new ErrorSalida('gpx-sin-hora');
  const inicio = conHora[0].h, s = vacias();
  for (const { p, h } of conHora) {
    const t = h - inicio; if (s.t.length && t <= s.t[s.t.length - 1]) continue;
    const e = p.extensions ?? {}, x = e.TrackPointExtension ?? {}, fc = num(x.hr ?? e.hr ?? e.heartrate);
    s.t.push(t); s.lat.push(num(p['@lat'])); s.lon.push(num(p['@lon'])); s.alt.push(num(p.ele)); s.km.push(NaN); s.vel.push(NaN);
    s.fc.push(fc > 25 ? fc : NaN); s.w.push(num(e.power ?? x.power ?? e.PowerInWatts)); s.cad.push(num(x.cad ?? e.cad ?? e.cadence)); s.temp.push(num(x.atemp ?? e.temp));
  }
  const trk = lista<any>(g.trk)[0];
  return cerrar(s, { inicio, formato: 'gpx', archivo, marca: palabra(String(g['@creator'] ?? '').split(' ')[0]), dispositivo: null, deporte: trk?.type ? String(trk.type) : null, nombre: String(trk?.name ?? '').trim() || null, propio: {} });
}

export interface ArchivoLeido { archivo: string; bytes: Uint8Array }
/** Abre ZIP y GZ, que es como Garmin y otras marcas entregan el original. */
export function desempaquetar(archivo: string, bytes: Uint8Array): ArchivoLeido[] {
  try {
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      return Object.entries(unzipSync(bytes, { filter: (f) => /\.(fit|gpx)(\.gz)?$/i.test(f.name) && !f.name.startsWith('__MACOSX') && f.originalSize < 80e6 })).flatMap(([n, b]) => desempaquetar(n.split('/').pop()!, b));
    }
    if (bytes[0] === 0x1f && bytes[1] === 0x8b) return desempaquetar(archivo.replace(/\.gz$/i, ''), gunzipSync(bytes));
  } catch { throw new ErrorSalida('dañado'); }
  return [{ archivo, bytes }];
}
export function leerSalida({ archivo, bytes }: ArchivoLeido): Actividad {
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(8, 12)) === '.FIT') return leerFit(bytes, archivo);
  const ini = new TextDecoder().decode(bytes.slice(0, 400));
  if (/<\?xml|<gpx|<[\w]+:gpx/.test(ini)) return leerGpxSalida(new TextDecoder().decode(bytes), archivo);
  throw new ErrorSalida('formato');
}
