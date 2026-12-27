import { createStore, del, get, set, values } from 'idb-keyval';
import { desempaquetar, ErrorSalida, ftpEstimado, leerSalida, mismaSalida, ponerPulso, recorridoDe, resumir, valorGrabacion, VERSION_CALCULO, type Actividad, type Ciclista, type CodigoErrorSalida, type Grabacion, type Resumen, type Series } from '@tudons/core';
import { t } from '../i18n/es';
import { nuevoId } from './eventos';
import { omitirGarmin } from './omitidas';

export interface Salida {
  id: string; inicio: number; nombre: string; grabaciones: Grabacion[];
  /** Grabación que manda y grabación de la que sale el pulso. */
  principal: string; pulso: string;
  /** Si el usuario eligió la fuente, no se cambia sola. */
  elegida?: boolean;
  resumen: Resumen; /** Identificadores en Garmin Connect, si vino de ahí. */
  garmin?: string[]; trazo: { km: number[]; lat: number[]; lon: number[]; esBucle: boolean } | null; ejemplo?: boolean;
}
// Los datos viven solo en este dispositivo. El archivo original se guarda sin tocar.
const salidas = createStore('tudons-salidas', 'salidas'), series = createStore('tudons-series', 'series'), originales = createStore('tudons-originales', 'originales'), perfil = createStore('tudons-perfil', 'perfil');

const pulsoAuto = (p: Grabacion, gs: Grabacion[]) => (p.tiene.fc ? p : gs.find((g) => g.tiene.fc) ?? p).id;
export async function leerSeries(s: Salida): Promise<Series> {
  const base = (await get<Series>(s.principal, series))!;
  if (s.pulso === s.principal) return base;
  const otra = await get<Series>(s.pulso, series), g = (id: string) => s.grabaciones.find((x) => x.id === id)!;
  return otra ? ponerPulso(base, g(s.principal).inicio, otra, g(s.pulso).inicio) : base;
}
/** Diferencia media entre el pulso de dos aparatos, o null si no se puede comparar. */
export async function diferenciaPulso(s: Salida): Promise<number | null> {
  const con = s.grabaciones.filter((g) => g.tiene.fc); if (con.length < 2) return null;
  const [a, b] = await Promise.all(con.slice(0, 2).map((g) => get<Series>(g.id, series))); if (!a || !b) return null;
  const m = ponerPulso(a, con[0].inicio, b, con[1].inicio); let q = 0, n = 0;
  a.fc.forEach((x, i) => { if (!Number.isNaN(x) && !Number.isNaN(m.fc[i])) { q += Math.abs(x - m.fc[i]); n++; } });
  return n > 60 ? q / n : null;
}
/** Rehace el resumen a partir de las series y guarda la salida. */
export async function guardarSalida(s: Salida): Promise<Salida> {
  const d = await leerSeries(s), g = s.grabaciones.find((x) => x.id === s.principal)!, r = recorridoDe(d)?.r, c = r ? Math.max(1, Math.floor(r.km.length / 300)) : 1;
  const cada = (a: number[]) => a.filter((_, i) => i % c === 0 || i === a.length - 1);
  const n: Salida = { ...s, inicio: g.inicio, resumen: resumir(g, d), trazo: r ? { km: cada(r.km), lat: cada(r.lat), lon: cada(r.lon), esBucle: r.esBucle } : null };
  await set(n.id, n, salidas); return n;
}
/** Tras mejorar un cálculo, vuelve a leer los archivos originales y rehace la salida. */
async function rehacer(s: Salida): Promise<Salida> {
  const gs = await Promise.all(s.grabaciones.map(async (g) => {
    const o = await get<Blob>(g.id, originales); if (!o) return g;
    try { const a = leerSalida({ archivo: g.archivo, bytes: new Uint8Array(await o.arrayBuffer()) }); await set(g.id, a.series, series); return { ...a.grabacion, id: g.id, importado: g.importado }; } catch { return g; }
  }));
  return guardarSalida({ ...s, grabaciones: gs });
}
export async function leerSalidas(): Promise<Salida[]> {
  const v = (await values(salidas)) as Salida[];
  return (await Promise.all(v.map((s) => (s.resumen.version === VERSION_CALCULO ? s : rehacer(s))))).sort((a, b) => b.inicio - a.inicio);
}
export const leerOriginal = async (id: string) => { const o = await get<Blob>(id, originales); return o ? new Uint8Array(await o.arrayBuffer()) : null; };
/** Recupera una salida de una copia, a partir de sus archivos originales. Devuelve false si ya estaba. */
export async function restaurarSalida(s: Salida, original: (id: string) => Uint8Array | undefined): Promise<boolean> {
  const ids = new Set(s.grabaciones.map((g) => g.id)), ya = (await leerSalidas()).some((x) => x.id === s.id || x.grabaciones.some((g) => ids.has(g.id)));
  if (ya) return false;
  // Se lee todo antes de guardar nada: una copia incompleta no deja una salida a medias.
  const l = s.grabaciones.map((g) => { const b = original(g.id); if (!b) throw new ErrorSalida('dañado'); return { g, b, a: leerSalida({ archivo: g.archivo, bytes: b }) }; });
  for (const { g, b, a } of l) { await set(g.id, a.series, series); await set(g.id, new Blob([b as BlobPart]), originales); }
  await guardarSalida({ ...s, grabaciones: l.map(({ g, a }) => ({ ...a.grabacion, id: g.id, importado: g.importado })) }); return true;
}
export async function borrarSalida(s: Salida) { if (s.garmin) omitirGarmin(s.garmin); await del(s.id, salidas); for (const g of s.grabaciones) { await del(g.id, series); await del(g.id, originales); } }

const nombreAuto = (inicio: number) => { const d = new Date(inicio * 1000), dia = new Intl.DateTimeFormat(t.local, { weekday: 'long' }).format(d); return t.salidas.momento(dia[0].toUpperCase() + dia.slice(1), d.getHours()); };
const huella = async (b: Uint8Array) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource)), (x) => x.toString(16).padStart(2, '0')).join('');

export interface Resultado { texto: string; mal: boolean; id?: string }
export async function anadir(a: Actividad, id: string, bytes: Uint8Array | null, ejemplo?: { nombre: string }): Promise<{ tipo: 'ok' | 'repetida' | 'unida'; s: Salida }> {
  const todas = await leerSalidas(), ya = todas.find((s) => s.grabaciones.some((g) => g.id === id));
  if (ya) return { tipo: 'repetida', s: ya };
  const g: Grabacion = { ...a.grabacion, id, importado: Date.now() };
  // El mismo aparato no graba dos salidas a la vez: es otra copia del mismo archivo.
  const copia = !ejemplo && g.marca && todas.find((s) => !s.ejemplo && s.grabaciones.some((x) => x.formato === g.formato && x.marca === g.marca && x.dispositivo === g.dispositivo && Math.abs(x.inicio - g.inicio) <= 2 && Math.abs(x.duracion - g.duracion) <= 2));
  if (copia) return { tipo: 'repetida', s: copia };
  await set(id, a.series, series); if (bytes) await set(id, new Blob([bytes as BlobPart]), originales);
  const otra = todas.find((s) => !s.ejemplo === !ejemplo && s.grabaciones.some((x) => mismaSalida(x, g)));
  if (otra) {
    const gs = [...otra.grabaciones, g], p = otra.elegida ? gs.find((x) => x.id === otra.principal)! : gs.reduce((x, y) => (valorGrabacion(y) > valorGrabacion(x) ? y : x));
    return { tipo: 'unida', s: await guardarSalida({ ...otra, nombre: g.nombre && otra.nombre === nombreAuto(otra.inicio) ? g.nombre : otra.nombre, grabaciones: gs, principal: p.id, pulso: otra.elegida ? otra.pulso : pulsoAuto(p, gs) }) };
  }
  return { tipo: 'ok', s: await guardarSalida({ id: nuevoId(), inicio: g.inicio, nombre: ejemplo?.nombre ?? g.nombre ?? nombreAuto(g.inicio), grabaciones: [g], principal: id, pulso: id, resumen: null as unknown as Resumen, trazo: null, ...(ejemplo ? { ejemplo: true } : {}) }) };
}
/** Importa uno a uno: un archivo malo no estropea los demás. */
export async function importar(archivos: File[]): Promise<Resultado[]> {
  const res: Resultado[] = [];
  const falla = (n: string, x: unknown) => res.push({ mal: true, texto: `${n}: ${t.salidas.e[x instanceof ErrorSalida ? (x.codigo as CodigoErrorSalida) : 'guardar']}` });
  for (const f of archivos) {
    try {
      const dentro = desempaquetar(f.name, new Uint8Array(await f.arrayBuffer()));
      if (!dentro.length) res.push({ mal: true, texto: `${f.name}: ${t.salidas.e.vacio}` });
      for (const x of dentro) try { const { tipo, s } = await anadir(leerSalida(x), await huella(x.bytes), x.bytes); res.push({ mal: false, id: s.id, texto: tipo === 'unida' ? t.salidas.unida(x.archivo, s.nombre) : t.salidas[tipo](x.archivo) }); } catch (y) { falla(x.archivo, y); }
    } catch (y) { falla(f.name, y); }
  }
  return res;
}

/** Apunta de qué actividad de Garmin viene una salida, sin rehacer nada. */
export const marcarGarmin = (s: Salida, id: string) => set(s.id, { ...s, garmin: [...new Set([...(s.garmin ?? []), id])] }, salidas);
export { huella };
export const leerCiclista = async (): Promise<Ciclista> => (await get<Ciclista>('yo', perfil)) ?? { peso: null, fcMax: null, ftp: null };
export const guardarCiclista = (c: Ciclista) => set('yo', c, perfil);
/** Lo que se deduce de las salidas cuando el perfil está vacío. Los ejemplos no cuentan. */
export function deducir(ss: Salida[], ejemplo = false) {
  const v = ss.filter((s) => !s.ejemplo === !ejemplo), hace90 = Date.now() / 1000 - 90 * 86400, fc = v.map((s) => s.resumen.fcMax).filter((x) => !Number.isNaN(x));
  // Lo último que el ciclista tenía puesto en su aparato.
  const aj = v.sort((a, b) => b.inicio - a.inicio).flatMap((s) => s.grabaciones.map((g) => g.ajustes ?? {})), del = (k: 'ftp' | 'fcMax' | 'peso') => aj.find((x) => x[k])?.[k] ?? null;
  return { aparato: { ftp: del('ftp'), fcMax: del('fcMax'), peso: del('peso') }, fcMax: fc.length ? Math.max(...fc) : null, ftp: ftpEstimado(v.filter((s) => ejemplo || s.inicio > hace90).map((s) => s.resumen)) };
}
