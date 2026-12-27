import { createStore, del, get, set, values } from 'idb-keyval';
import type { MarcaGpx, PuntoRecorrido, Recorrido } from '@tudons/core';

export type Modalidad = 'marcha' | 'competicion' | 'entrenamiento';
export interface Evento {
  id: string; nombre: string; fecha: string; salida: string; zona: string; modalidad: Modalidad;
  objetivoMin: number | null; recorrido: Recorrido; puntos: PuntoRecorrido[]; ejemplo?: boolean;
  /** Identificador del directo, si se ha compartido. */
  nube?: string;
}
export type Marcas = MarcaGpx[];

// De momento todo vive en el dispositivo. En la fase 2, este archivo es el único que habla con Firebase.
const almacen = createStore('tudons', 'eventos');
export const nuevoId = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
export const leerEventos = async () => ((await values(almacen)) as Evento[]).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre));
export const leerEvento = (id: string) => get<Evento>(id, almacen);
export const guardarEvento = (e: Evento) => set(e.id, e, almacen);
export const borrarEvento = (id: string) => del(id, almacen);
export const zonaLocal = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid';
