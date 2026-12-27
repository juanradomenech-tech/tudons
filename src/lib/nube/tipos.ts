/** Lo mínimo que la app necesita del servidor. Solo `firebase.ts` conoce Firebase. */
export type Rutas = Record<string, unknown>;
export type Verificar = (codigo: string) => Promise<void>;
export interface Accesos { google?: string; apple?: string; correo?: string; movil?: string }
export interface Nube {
  oirSesion(cb: (uid: string | null) => void): () => void;
  pedirCodigo(tel: string, ancla: HTMLElement): Promise<Verificar>;
  entrarGoogle(): Promise<void>;
  /** Solo en la app de iPhone. */
  entrarApple(): Promise<void>;
  crearCorreo(correo: string, clave: string): Promise<void>;
  entrarCorreo(correo: string, clave: string): Promise<void>;
  recuperarClave(correo: string): Promise<void>;
  /** Formas de entrar que ya tiene esta cuenta. */
  accesos(): Accesos;
  /** Añaden otra forma de entrar a la misma cuenta. */
  unirGoogle(): Promise<void>;
  unirApple(): Promise<void>;
  unirCorreo(correo: string, clave: string): Promise<void>;
  unirMovil(tel: string, ancla: HTMLElement): Promise<Verificar>;
  salir(): Promise<void>;
  borrarAcceso(): Promise<void>;
  /** Escribe varias rutas a la vez: o todas o ninguna. null borra. */
  poner(r: Rutas): Promise<void>;
  leer<T>(ruta: string): Promise<T | null>;
  oir<T>(ruta: string, cb: (v: T | null) => void, falla: () => void, ultimos?: number): () => void;
  /** Llama a una función del servidor. */
  llamar<T>(nombre: string, datos: Record<string, unknown>): Promise<T>;
  /** Se cambia por la hora del servidor al guardar. */
  AHORA: unknown;
  /** Diferencia entre el reloj del servidor y el del móvil, en ms. */
  desfase(): number;
}
export type CodigoErrorNube = 'codigo' | 'caducado' | 'intentos' | 'telefono' | 'red' | 'permiso' | 'robot' | 'reciente' | 'clave' | 'correoUsado' | 'correoMal' | 'claveCorta' | 'cancelado' | 'ventana' | 'yaUnido' | 'otro';
export class ErrorNube extends Error { constructor(public codigo: CodigoErrorNube) { super(codigo); } }
