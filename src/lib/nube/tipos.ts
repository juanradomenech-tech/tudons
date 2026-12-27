/** Lo mínimo que la app necesita del servidor. Solo `firebase.ts` conoce Firebase. */
export type Rutas = Record<string, unknown>;
export type Verificar = (codigo: string) => Promise<void>;
export interface Nube {
  oirSesion(cb: (uid: string | null) => void): () => void;
  pedirCodigo(tel: string, ancla: HTMLElement): Promise<Verificar>;
  salir(): Promise<void>;
  borrarAcceso(): Promise<void>;
  /** Escribe varias rutas a la vez: o todas o ninguna. null borra. */
  poner(r: Rutas): Promise<void>;
  leer<T>(ruta: string): Promise<T | null>;
  oir<T>(ruta: string, cb: (v: T | null) => void, falla: () => void, ultimos?: number): () => void;
  /** Se cambia por la hora del servidor al guardar. */
  AHORA: unknown;
  /** Diferencia entre el reloj del servidor y el del móvil, en ms. */
  desfase(): number;
}
export type CodigoErrorNube = 'codigo' | 'caducado' | 'intentos' | 'telefono' | 'red' | 'permiso' | 'robot' | 'reciente' | 'otro';
export class ErrorNube extends Error { constructor(public codigo: CodigoErrorNube) { super(codigo); } }
