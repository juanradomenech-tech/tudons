import { distanciaM } from './geo';
/** Por debajo de esto se está parado: el mismo límite que al analizar una salida (3 km/h). */
const PARADO_MS = 3 / 3.6, TRAMO_MS = 8000;
/** Autopausa: suma el tiempo sin avanzar, en ms. Mira tramos de 8 s o más, porque en menos manda el error del GPS. */
export function crearPausa(previa?: { lat: number; lon: number; t: number; parado: number } | null) {
  let a = previa ? { lat: previa.lat, lon: previa.lon, t: previa.t } : null, parado = previa?.parado ?? 0, pausa = false;
  return {
    lee(lat: number, lon: number, t: number) {
      if (!a) { a = { lat, lon, t }; return parado; }
      const dt = t - a.t; if (dt < TRAMO_MS) return parado;
      pausa = distanciaM(a.lat, a.lon, lat, lon) / (dt / 1000) < PARADO_MS; if (pausa) parado += dt; a = { lat, lon, t }; return parado;
    },
    get parado() { return parado; }, get enPausa() { return pausa; },
  };
}
