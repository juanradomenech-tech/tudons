import { setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import trabajador from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';

// Se sirve tal cual: si Vite lo vuelve a empaquetar, el mapa falla con «e is not defined».
setWorkerUrl(trabajador);
/** Para cambiar de proveedor de mapas basta con esta dirección. */
const ESTILO = import.meta.env.VITE_MAPA_ESTILO || 'https://tiles.openfreemap.org/styles/dark';
const VACIO: StyleSpecification = { version: 8, sources: {}, layers: [{ id: 'fondo', type: 'background', paint: { 'background-color': '#0b0b0b' } }] };

/** Para dibujar hace falta ver bien las carreteras: mapa claro. */
export const ESTILO_CLARO = 'https://tiles.openfreemap.org/styles/liberty';
export async function estilo(dir = ESTILO): Promise<{ s: StyleSpecification; falla: boolean }> {
  if (import.meta.env.VITE_DEMO) return { s: VACIO, falla: true };
  try {
    const r = await fetch(dir, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    return { s: await r.json(), falla: false };
  } catch { return { s: VACIO, falla: true }; }
}
