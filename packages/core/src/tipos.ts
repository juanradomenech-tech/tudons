export interface PuntoGeo { lat: number; lon: number; ele: number | null }
export interface MarcaGpx { nombre: string; lat: number; lon: number }

/** Recorrido ya tratado: una muestra cada ~20 m, en listas paralelas. */
export interface Recorrido {
  km: number[];
  lat: number[];
  lon: number[];
  /** Altitud suavizada en metros. Vacía si el GPX no la trae. */
  ele: number[];
  distanciaKm: number;
  desnivelPos: number | null;
  desnivelNeg: number | null;
  esBucle: boolean;
}

export type Categoria = 'HC' | '1' | '2' | '3' | '4' | null;
export interface Puerto {
  iniKm: number; finKm: number; longitudKm: number;
  desnivel: number; pendienteMedia: number; pendienteMax: number;
  altitud: number; categoria: Categoria;
}

/** `avituallamiento` es solo el oficial del evento. Un bar, una gasolinera o una fuente del mapa llevan su propio tipo. */
export type TipoPunto = 'avituallamiento' | 'bar' | 'gasolinera' | 'fuente' | 'control' | 'corte' | 'animar' | 'otro';
/** Donde se puede rellenar el bidón. */
export const conAgua = (p: { tipo: TipoPunto }) => p.tipo === 'avituallamiento' || p.tipo === 'bar' || p.tipo === 'gasolinera' || p.tipo === 'fuente';
export interface PuntoRecorrido {
  id: string; km: number; tipo: TipoPunto; nombre: string;
  /** Dónde está, si viene del mapa: «Sella» o, si queda apartado, con `aKm`. */
  sitio?: string; /** Kilómetros en línea recta hasta esa localidad. Solo si está fuera de ella. */ aKm?: number;
  /** Hora límite «HH:MM» en la zona del evento. Vale para cualquier tipo. */
  corte?: string;
  /** Días después de la salida en que cae el corte (0 = mismo día). */
  corteDia?: number;
}
