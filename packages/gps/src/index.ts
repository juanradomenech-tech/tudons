import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
export interface Lectura { lat: number; lon: number; precision: number; t: number }
/** GPS que sigue con la pantalla apagada mientras se comparte la posición. Solo iPhone. */
export interface Gps {
  /** Pide el permiso «Mientras se usa la app». Falla con código DENEGADO si no lo hay. */
  empezar(): Promise<void>;
  parar(): Promise<void>;
  addListener(suceso: 'posicion', f: (l: Lectura) => void): Promise<PluginListenerHandle>;
  addListener(suceso: 'fallo', f: (e: { codigo: 'DENEGADO' | 'SIN_SENAL' }) => void): Promise<PluginListenerHandle>;
}
export const Gps = registerPlugin<Gps>('TudonsGps');
