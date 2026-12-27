/** Formato común de cualquier marca. Las series son listas paralelas; NaN = sin dato. */
export interface Series {
  /** Segundos desde el inicio de la grabación. */
  t: number[];
  lat: number[]; lon: number[]; alt: number[];
  /** Kilómetros acumulados. */
  km: number[];
  vel: number[]; fc: number[]; w: number[]; cad: number[]; temp: number[];
  /** Vatios según la energía acumulada del potenciómetro: no pierde los mensajes que no llegaron. Solo para medias de 1 minuto o más. */
  ene?: number[];
}
export type FormatoOrigen = 'fit' | 'gpx';
export interface Extra {
  kcal?: number; bajada?: number; tempMin?: number; tempMax?: number; bateria?: [number, number];
  cambiosPlato?: number; cambiosPinon?: number;
  /** Cambio electrónico: desde el segundo `t` se lleva ese plato y ese piñón (dientes). */
  marchas?: { t: number; plato: number; pinon: number }[];
  /** Medias de sensores menos habituales. */
  respiracion?: number; pedalDerecha?: number; eficacia?: number; suavidad?: number;
}
export interface Grabacion {
  id: string;
  /** Actividad de Garmin Connect de la que se trajo. */
  garmin?: string;
  /** Inicio en segundos UTC desde 1970. */
  inicio: number;
  duracion: number;
  formato: FormatoOrigen; archivo: string; importado: number;
  marca: string | null; dispositivo: string | null; deporte: string | null; nombre: string | null;
  /** Totales que da el propio dispositivo, si vienen en el archivo. */
  propio: { distanciaKm?: number; desnivel?: number };
  /** Lo que el ciclista tiene puesto en su aparato. Solo se ofrece como sugerencia o a falta de perfil. */
  ajustes?: { ftp?: number; fcMax?: number; peso?: number };
  /** Lo demás que trae el archivo. Solo aparece lo que el aparato grabó. */
  extra?: Extra;
  tiene: { gps: boolean; alt: boolean; fc: boolean; w: boolean; cad: boolean };
}
export interface Actividad { grabacion: Omit<Grabacion, 'id' | 'importado'>; series: Series }
export type CodigoErrorSalida = 'formato' | 'dañado' | 'sin-datos' | 'gpx-sin-hora' | 'otro-deporte';
export class ErrorSalida extends Error { constructor(public codigo: CodigoErrorSalida) { super(codigo); } }

/** Dos grabaciones son la misma salida si coinciden en al menos el 80 % de la más corta. */
export function mismaSalida(a: Pick<Grabacion, 'inicio' | 'duracion'>, b: Pick<Grabacion, 'inicio' | 'duracion'>): boolean {
  const comun = Math.min(a.inicio + a.duracion, b.inicio + b.duracion) - Math.max(a.inicio, b.inicio);
  return comun > 0 && comun / Math.max(1, Math.min(a.duracion, b.duracion)) >= 0.8;
}
/** Qué grabación manda: la que tiene potencia; después GPS, pulso y duración. */
export const valorGrabacion = (g: Grabacion) => (g.tiene.w ? 8 : 0) + (g.tiene.gps ? 4 : 0) + (g.tiene.alt ? 2 : 0) + (g.tiene.fc ? 1 : 0) + Math.min(0.9, g.duracion / 1e6);

/** Lleva el pulso de una grabación a otra, alineando por hora UTC. No mezcla ni promedia. */
export function ponerPulso(base: Series, inicioBase: number, otra: Series, inicioOtra: number): Series {
  const des = inicioBase - inicioOtra, fc: number[] = [];
  let j = 0;
  for (const t of base.t) {
    const x = t + des;
    while (j < otra.t.length - 1 && Math.abs(otra.t[j + 1] - x) <= Math.abs(otra.t[j] - x)) j++;
    fc.push(Math.abs(otra.t[j] - x) <= 5 ? otra.fc[j] : NaN);
  }
  return { ...base, fc };
}
