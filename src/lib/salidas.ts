import { conComentario, sinComentario, unir, type Comentario } from './comentarios';
import { clear, createStore, del, get, set, values } from 'idb-keyval';
import { desempaquetar, ErrorSalida, ftpEstimado, leerSalida, mismaSalida, ponerPulso, recorridoDe, resumir, valorGrabacion, VERSION_CALCULO, type Actividad, type Ciclista, type CodigoErrorSalida, type Grabacion, type Resumen, type Series } from '@tudons/core';
import { t } from '../i18n/es';
import { apuntarBorrado, haCambiado } from './cambios';
import { nuevoId } from './eventos';
import { omitirGarmin } from './omitidas';
import { hoyIso } from './formato';
import { cambiaPico } from './preparacion';

/** Cómo se sintió: esfuerzo de 1 a 10 y piernas. */
export interface Nota { e?: number; p?: 'mal' | 'normal' | 'bien'; /** Lo que ha salido de un comentario y no se ha puesto a mano. */ a?: ('e' | 'p')[]; /** Lo que ha contado de ella. */ c?: Comentario[] }
export interface Salida {
  id: string; inicio: number; nombre: string; grabaciones: Grabacion[];
  /** Grabación que manda y grabación de la que sale el pulso. */
  principal: string; pulso: string;
  /** Si el usuario eligió la fuente, no se cambia sola. */
  elegida?: boolean;
  mod?: number; nota?: Nota;
  resumen: Resumen; /** Identificadores en Garmin Connect, si vino de ahí. */
  garmin?: string[]; trazo: { km: number[]; lat: number[]; lon: number[]; esBucle: boolean } | null; ejemplo?: boolean;
}
/** Lo que se guarda en la cuenta: el resto se vuelve a calcular a partir del archivo original. */
export interface FichaSalida extends Pick<Salida, 'id' | 'inicio' | 'nombre' | 'principal' | 'pulso' | 'elegida' | 'garmin' | 'nota'> { grabaciones: Pick<Grabacion, 'id' | 'archivo' | 'importado' | 'inicio' | 'duracion' | 'garmin'>[] }
// El archivo original se guarda sin tocar.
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
export async function guardarSalida(s: Salida, mod?: number): Promise<Salida> {
  const d = await leerSeries(s), g = s.grabaciones.find((x) => x.id === s.principal)!, r = recorridoDe(d)?.r, c = r ? Math.max(1, Math.floor(r.km.length / 300)) : 1;
  const cada = (a: number[]) => a.filter((_, i) => i % c === 0 || i === a.length - 1);
  // La pantalla puede tener una copia de antes de poner la nota: no se pisa.
  const nota = s.nota ?? (await get<Salida>(s.id, salidas))?.nota, n: Salida = { ...s, ...(nota ? { nota } : {}), mod: mod ?? Date.now(), inicio: g.inicio, resumen: resumir(g, d), trazo: r ? { km: cada(r.km), lat: cada(r.lat), lon: cada(r.lon), esBucle: r.esBucle } : null };
  await set(n.id, n, salidas); if (!mod && !n.ejemplo) haCambiado(); return n;
}
/** Pone una nota que llega de la cuenta, con la hora de cambio que toca, sin avisar de un cambio nuevo. */
export async function fijarNota(id: string, nota: Nota, mod: number) { const s = await get<Salida>(id, salidas); if (s) await set(id, { ...s, nota, mod }, salidas); }
/** No toca los archivos: solo la ficha. */
export async function guardarNota(id: string, x: Pick<Nota, 'e' | 'p'>) { await cambiaNota(id, (n) => ({ ...n, ...x, ...(n.a ? { a: n.a.filter((k) => x[k] === undefined) } : {}) })); }
/** Siempre sobre lo último guardado: la pantalla puede tener una copia vieja. */
async function cambiaNota(id: string, f: (n: Nota) => Nota) { const s = await get<Salida>(id, salidas); if (!s) throw new Error('sin-salida'); await set(id, { ...s, nota: f(s.nota ?? {}), mod: Date.now() }, salidas); if (!s.ejemplo) haCambiado(); }
export const comentarSalida = (id: string, c: Comentario) => cambiaNota(id, (n) => conComentario(n, c));
export const quitarComentarioSalida = (id: string, cuando: number) => cambiaNota(id, (n) => sinComentario(n, cuando));
/** Tras mejorar un cálculo, vuelve a leer los archivos originales y rehace la salida. */
async function rehacer(s: Salida): Promise<Salida> {
  const gs = await Promise.all(s.grabaciones.map(async (g) => {
    const o = await get<Blob>(g.id, originales); if (!o) return g;
    try { const a = leerSalida({ archivo: g.archivo, bytes: new Uint8Array(await o.arrayBuffer()) }); await set(g.id, a.series, series); return { ...a.grabacion, id: g.id, importado: g.importado, ...(g.garmin ? { garmin: g.garmin } : {}) }; } catch { return g; }
  }));
  return guardarSalida({ ...s, grabaciones: gs }, s.mod ?? 1);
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
export async function borrarSalida(s: Salida, deCuenta = false) {
  if (s.garmin && !deCuenta) omitirGarmin(s.garmin);
  await del(s.id, salidas); for (const g of s.grabaciones) { await del(g.id, series); await del(g.id, originales); }
  if (!deCuenta && !s.ejemplo) apuntarBorrado('salidas', s.id);
}
const histos = createStore('tudons-histogramas', 'histogramas');
export const vaciarSalidas = async () => { for (const x of [salidas, series, originales, perfil, histos]) await clear(x); };
/** Elige qué grabación manda, salvo que el usuario ya lo haya decidido. */
function componer(s: Salida, gs: Grabacion[]): Salida {
  const p = (s.elegida && gs.find((x) => x.id === s.principal)) || gs.reduce((x, y) => (valorGrabacion(y) > valorGrabacion(x) ? y : x));
  return { ...s, grabaciones: gs, principal: p.id, pulso: s.elegida && gs.some((x) => x.id === s.pulso) ? s.pulso : pulsoAuto(p, gs) };
}
/** Manda la primera, con los comentarios de las dos. */
export const unirNota = (a: Nota, b: Nota | undefined): Nota => { const c = unir(a.c, b?.c); return c?.length ? { ...a, c } : a; };
/** Pone en el dispositivo una salida de la cuenta. Si ya estaba con otro identificador, las une y devuelve el que sobra. */
export async function aplicarSalida(f: FichaSalida, mod: number, original: (g: FichaSalida['grabaciones'][number]) => Promise<Uint8Array | null>): Promise<string | null> {
  const todas = (await leerSalidas()).filter((s) => !s.ejemplo), igual = todas.find((s) => s.id === f.id), otra = igual ? undefined : todas.find((s) => s.grabaciones.some((g) => f.grabaciones.some((x) => x.id === g.id || mismaSalida(x, g)))), l = igual ?? otra;
  const nuevas: Grabacion[] = [];
  for (const g of f.grabaciones) {
    if (l?.grabaciones.some((x) => x.id === g.id)) continue;
    const b = await original(g); if (!b) throw new ErrorSalida('sin-datos');
    const x = desempaquetar(g.archivo, b)[0]; if (!x) throw new ErrorSalida('sin-datos');
    const a = leerSalida({ archivo: g.archivo, bytes: x.bytes });
    await set(g.id, a.series, series); await set(g.id, new Blob([x.bytes as BlobPart]), originales);
    nuevas.push({ ...a.grabacion, id: g.id, importado: g.importado, ...(g.garmin ? { garmin: g.garmin } : {}) });
  }
  const suyo = { id: f.id, nombre: f.nombre, principal: f.principal, pulso: f.pulso, elegida: f.elegida, garmin: [...new Set([...(l?.garmin ?? []), ...(f.garmin ?? [])])], ...(f.nota ? { nota: unirNota(f.nota, l?.nota) } : {}) };
  if (!l) { await guardarSalida({ ...suyo, inicio: f.inicio, grabaciones: nuevas, resumen: null as unknown as Resumen, trazo: null }, mod); return null; }
  const gs = [...l.grabaciones, ...nuevas], manda = mod > (l.mod ?? 1);
  // Mismo criterio en todos los dispositivos: se queda el identificador menor.
  const id = f.id < l.id ? f.id : l.id, sobra = id === f.id ? l.id : f.id;
  await guardarSalida({ ...componer({ ...l, ...(manda ? suyo : {}) }, gs), id }, igual && !l.grabaciones.some((g) => !f.grabaciones.some((x) => x.id === g.id)) && manda ? mod : undefined);
  if (sobra === id) return null;
  await del(sobra, salidas); return sobra;
}

const nombreAuto = (inicio: number) => { const d = new Date(inicio * 1000), dia = new Intl.DateTimeFormat(t.local, { weekday: 'long' }).format(d); return t.salidas.momento(dia[0].toUpperCase() + dia.slice(1), d.getHours()); };
const huella = async (b: Uint8Array) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource)), (x) => x.toString(16).padStart(2, '0')).join('');

export interface Resultado { texto: string; mal: boolean; id?: string }
export async function anadir(a: Actividad, id: string, bytes: Uint8Array | null, ejemplo?: { nombre: string }, garmin?: string): Promise<{ tipo: 'ok' | 'repetida' | 'unida'; s: Salida }> {
  const todas = await leerSalidas(), ya = todas.find((s) => s.grabaciones.some((g) => g.id === id));
  if (ya) return { tipo: 'repetida', s: ya };
  const g: Grabacion = { ...a.grabacion, id, importado: Date.now(), ...(garmin ? { garmin } : {}) };
  // El mismo aparato no graba dos salidas a la vez: es otra copia del mismo archivo.
  const copia = !ejemplo && g.marca && todas.find((s) => !s.ejemplo && s.grabaciones.some((x) => x.formato === g.formato && x.marca === g.marca && x.dispositivo === g.dispositivo && Math.abs(x.inicio - g.inicio) <= 2 && Math.abs(x.duracion - g.duracion) <= 2));
  if (copia) return { tipo: 'repetida', s: copia };
  await set(id, a.series, series); if (bytes) await set(id, new Blob([bytes as BlobPart]), originales);
  const otra = todas.find((s) => !s.ejemplo === !ejemplo && s.grabaciones.some((x) => mismaSalida(x, g)));
  if (otra) {
    return { tipo: 'unida', s: await guardarSalida(componer({ ...otra, nombre: g.nombre && otra.nombre === nombreAuto(otra.inicio) ? g.nombre : otra.nombre }, [...otra.grabaciones, g])) };
  }
  return { tipo: 'ok', s: await guardarSalida({ id: ejemplo ? nuevoId() : `s-${id.slice(0, 24)}`, inicio: g.inicio, nombre: ejemplo?.nombre ?? g.nombre ?? nombreAuto(g.inicio), grabaciones: [g], principal: id, pulso: id, resumen: null as unknown as Resumen, trazo: null, ...(ejemplo ? { ejemplo: true } : {}) }) };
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
export async function marcarGarmin(s: Salida, id: string) { if (s.garmin?.includes(id)) return; await set(s.id, { ...s, mod: Date.now(), garmin: [...(s.garmin ?? []), id] }, salidas); haCambiado(); }
export { huella };
export const leerCiclista = async (): Promise<Ciclista> => (await get<Ciclista>('yo', perfil)) ?? { peso: null, fcMax: null, ftp: null };
export const guardarCiclista = async (c: Ciclista, mod?: number) => { await set('yo', { ...c, mod: mod ?? Date.now() }, perfil); if (!mod) haCambiado(); };
/** Apunta un test de 20 minutos. Si es el último, el FTP pasa a ser el 95 % de sus vatios. */
export const guardarTest = async (x: { dia: string; w: number; id: string }) => { const { mod: _, ...yo } = await leerCiclista(), tests = [...(yo.tests ?? []).filter((q) => q.id !== x.id && q.dia !== x.dia), { ...x, w: Math.round(x.w) }].sort((a, b) => (a.dia < b.dia ? -1 : 1)), nuevo = tests[tests.length - 1].id === x.id && Date.now() - Date.parse(x.dia) < 42 * 864e5; await guardarCiclista({ ...yo, tests, ...(nuevo ? { ftp: Math.round(x.w * 0.95) } : {}) }); };
export const quitarTest = async (id: string) => { const { mod: _, ...yo } = await leerCiclista(); await guardarCiclista({ ...yo, tests: (yo.tests ?? []).filter((q) => q.id !== id) }); };
export const guardarCome = async (come: NonNullable<Ciclista['come']>) => { const { mod: _, ...yo } = await leerCiclista(); await guardarCiclista({ ...yo, come }); };
/** Cambia la fecha del pico sin tocar el resto del perfil. */
export const guardarPico = async (pico: Ciclista['pico']) => { const { mod: _, ...yo } = await leerCiclista(); await guardarCiclista({ ...yo, pico: pico ? cambiaPico(yo.pico, pico, hoyIso()) : null }); };
/** Lo que se deduce de las salidas cuando el perfil está vacío. Los ejemplos no cuentan. */
export function deducir(ss: Salida[], ejemplo = false) {
  const v = ss.filter((s) => !s.ejemplo === !ejemplo), hace90 = Date.now() / 1000 - 90 * 86400, fc = v.map((s) => s.resumen.fcMax).filter((x) => !Number.isNaN(x));
  // Lo último que el ciclista tenía puesto en su aparato.
  const aj = v.sort((a, b) => b.inicio - a.inicio).flatMap((s) => s.grabaciones.map((g) => g.ajustes ?? {})), del = (k: 'ftp' | 'fcMax' | 'peso') => aj.find((x) => x[k])?.[k] ?? null;
  return { aparato: { ftp: del('ftp'), fcMax: del('fcMax'), peso: del('peso') }, fcMax: fc.length ? Math.max(...fc) : null, ftp: ftpEstimado(v.filter((s) => ejemplo || s.inicio > hace90).map((s) => s.resumen)) };
}
