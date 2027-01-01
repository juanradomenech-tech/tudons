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
/** Agenda del iPhone: devuelve solo el teléfono elegido, o nada si se cancela. */
export interface Contacto { elegir(): Promise<{ numero?: string; nombre?: string }> }
export const Contacto = registerPlugin<Contacto>('TudonsContacto');
/** Apple Salud: fases del sueño que han guardado el Apple Watch u otras apps. */
export interface Salud { pedir(): Promise<void>; sueno(o: { dias: number }): Promise<{ tramos: { ini: number; fin: number; fase: 'des' | 'rem' | 'lig' | 'prof' | 'dor'; fuente: string }[] }>;
  /** Por aparato y día: [medianoche en ms, valor]. */
  medidas(o: { dias: number }): Promise<{ medidas: Record<string, { fuente: string; apple: boolean; dias: [number, number][] }[]> }>;
  /** Pulsaciones entre dos horas (ms), por aparato: [hora en ms, lpm]. */
  pulso(o: { ini: number; fin: number }): Promise<{ series: { fuente: string; apple?: boolean; puntos: [number, number][] }[] }>;
  /** Anillos de actividad de hoy, con el dibujo oficial en PNG (base64) si se ha podido hacer. */
  anillos(o: { lado: number }): Promise<{ hoy?: { mov: number; movMeta: number; eje: number; ejeMeta: number; pie: number; pieMeta: number; dibujo?: string } }> }
export const Salud = registerPlugin<Salud>('TudonsSalud');
/** Voz del iPhone, también con la pantalla apagada. `golpes`: vibraciones. `espera`: segundos antes de hablar, para no pisar el sonido del aviso. */
export interface Voz { decir(o: { texto: string; golpes?: number; espera?: number }): Promise<void>; callar(): Promise<void> }
export const Voz = registerPlugin<Voz>('TudonsVoz');
/** Dictado dentro del iPhone. Falla con código DENEGADO, NO_HAY o FALLO. «fin» llega solo, tras un silencio. */
export interface Oido { empezar(o: { palabras: string[] }): Promise<void>; parar(): Promise<void>; addListener(suceso: 'texto', f: (x: { texto: string }) => void): Promise<PluginListenerHandle>; addListener(suceso: 'fin', f: () => void): Promise<PluginListenerHandle> }
export const Oido = registerPlugin<Oido>('TudonsOido');
/** La IA de Apple, dentro del iPhone. `hay`: «si», o por qué no. `entender` devuelve ceros en lo que la persona no ha dicho. */
export interface IA { estado(): Promise<{ hay: 'si' | 'version' | 'aparato' | 'apagada' | 'descargando' | 'idioma' }>; responder(o: { instrucciones: string; pregunta: string }): Promise<{ texto: string }>; entender(o: { instrucciones: string; frase: string }): Promise<{ dias: { dia: string; deporte: string; km: number; m: number; min: number; ritmo: string; descanso: boolean }[] }> }
export const IA = registerPlugin<IA>('TudonsIA');
