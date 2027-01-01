import type { Comentario } from './comentarios';
import { clear, createStore, del, get, set, values } from 'idb-keyval';
import { apuntarBorrado, haCambiado } from './cambios';
import { tipoDeNombre, type Desde, type MarcaGpx, type PuntoRecorrido, type Recorrido } from '@tudons/core';

export type Modalidad = 'marcha' | 'competicion' | 'entrenamiento';
export interface Evento {
  id: string; nombre: string; fecha: string; salida: string; zona: string; modalidad: Modalidad;
  objetivoMin: number | null; recorrido: Recorrido; puntos: PuntoRecorrido[]; ejemplo?: boolean;
  /** Desde cuándo se cuenta el tiempo. */
  desde?: Desde;
  /** Identificador del directo, si se ha compartido. */
  nube?: string;
  /** Lo que ha contado de él. */
  comentarios?: Comentario[];
  /** Hora del último cambio, para saber qué versión es la buena. */
  mod?: number;
}
/** Si no se ha elegido: con cortes horarios manda la hora oficial; sin ellos, cuándo se sale de verdad. */
export const cuentaDesde = (e: Pick<Evento, 'desde' | 'puntos'>): Desde => e.desde ?? (e.puntos.some((p) => p.corte) ? 'oficial' : 'salgo');
export type Marcas = MarcaGpx[];

// Se guarda en el dispositivo y, si hay cuenta, `cuenta.ts` lo lleva a ella.
const almacen = createStore('tudons', 'eventos');
export const nuevoId = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
/** Los puntos importados antes de deducir su tipo se quedaron como «Otro»: se corrigen al leerlos. */
export const conTipo = (l: PuntoRecorrido[]) => l.map((p) => (p.tipo === 'otro' ? { ...p, tipo: tipoDeNombre(p.nombre) } : p));
const alDia = (e: Evento): Evento => ({ ...e, puntos: conTipo(e.puntos) });
export const leerEventos = async () => ((await values(almacen)) as Evento[]).map(alDia).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.salida.localeCompare(b.salida) || a.nombre.localeCompare(b.nombre));
/** Próximos, del más cercano al más lejano; realizados, del más reciente al más antiguo. `hechos`: los de hoy que ya se han corrido. */
export function repartir<E extends Pick<Evento, 'id' | 'fecha' | 'salida'>>(evs: E[], hoy: string, hechos: ReadonlySet<string>) {
  const ya = (e: E) => e.fecha < hoy || (e.fecha === hoy && hechos.has(e.id)), l = [...evs].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.salida.localeCompare(b.salida));
  return { proximos: l.filter((e) => !ya(e)), realizados: l.filter(ya).reverse() };
}
export const leerEvento = async (id: string) => { const e = await get<Evento>(id, almacen); return e && alDia(e); };
/** `mod` solo se indica al traerlo de la cuenta. */
export const guardarEvento = async (e: Evento, mod?: number) => { await set(e.id, { ...e, mod: mod ?? Date.now() }, almacen); if (!mod && !e.ejemplo) haCambiado(); };
export async function comentarEvento(id: string, c: Comentario) { const e = await leerEvento(id); if (!e) throw new Error('sin-evento'); await guardarEvento({ ...e, comentarios: [...(e.comentarios ?? []), c] }); }
export async function quitarComentarioEvento(id: string, cuando: number) { const e = await leerEvento(id); if (e) await guardarEvento({ ...e, comentarios: (e.comentarios ?? []).map((c) => (c.t === cuando ? { t: cuando, x: '', b: true as const } : c)) }); }
export const borrarEvento = async (id: string, deCuenta = false) => { await del(id, almacen); if (!deCuenta) apuntarBorrado('eventos', id); };
export const vaciarEventos = () => clear(almacen);
export const zonaLocal = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid';
