import { clear, createStore, del, get, set, values } from 'idb-keyval';
import { apuntarBorrado, haCambiado } from './cambios';
import type { MarcaGpx, PuntoRecorrido, Recorrido } from '@tudons/core';

export type Modalidad = 'marcha' | 'competicion' | 'entrenamiento';
export interface Evento {
  id: string; nombre: string; fecha: string; salida: string; zona: string; modalidad: Modalidad;
  objetivoMin: number | null; recorrido: Recorrido; puntos: PuntoRecorrido[]; ejemplo?: boolean;
  /** Identificador del directo, si se ha compartido. */
  nube?: string;
  /** Hora del último cambio, para saber qué versión es la buena. */
  mod?: number;
}
export type Marcas = MarcaGpx[];

// Se guarda en el dispositivo y, si hay cuenta, `cuenta.ts` lo lleva a ella.
const almacen = createStore('tudons', 'eventos');
export const nuevoId = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
export const leerEventos = async () => ((await values(almacen)) as Evento[]).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre));
export const leerEvento = (id: string) => get<Evento>(id, almacen);
/** `mod` solo se indica al traerlo de la cuenta. */
export const guardarEvento = async (e: Evento, mod?: number) => { await set(e.id, { ...e, mod: mod ?? Date.now() }, almacen); if (!mod && !e.ejemplo) haCambiado(); };
export const borrarEvento = async (id: string, deCuenta = false) => { await del(id, almacen); if (!deCuenta) apuntarBorrado('eventos', id); };
export const vaciarEventos = () => clear(almacen);
export const zonaLocal = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid';
