import { useEffect, useRef, useState } from 'react';
import { GeoJSONSource, LngLatBounds, Map as MapaGL, Marker, NavigationControl, setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import trabajador from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { enKm, type PuntoRecorrido, type Recorrido } from '@tudons/core';
import { t } from '../i18n/es';

// Se sirve tal cual: si Vite lo vuelve a empaquetar, el mapa falla con «e is not defined».
setWorkerUrl(trabajador);
/** Para cambiar de proveedor de mapas basta con esta dirección. */
const ESTILO = import.meta.env.VITE_MAPA_ESTILO || 'https://tiles.openfreemap.org/styles/dark';
const VACIO: StyleSpecification = { version: 8, sources: {}, layers: [{ id: 'fondo', type: 'background', paint: { 'background-color': '#0b0b0b' } }] };

async function estilo(): Promise<{ s: StyleSpecification; falla: boolean }> {
  if (import.meta.env.VITE_DEMO) return { s: VACIO, falla: true };
  try {
    const r = await fetch(ESTILO, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(String(r.status));
    return { s: await r.json(), falla: false };
  } catch { return { s: VACIO, falla: true }; }
}

interface Props { r: Recorrido; puntos: PuntoRecorrido[]; km: number | null; marcha?: { km: number; viejo: boolean; lat?: number; lon?: number } | null }
export default function Mapa({ r, puntos, km, marcha }: Props) {
  const caja = useRef<HTMLDivElement>(null), mapa = useRef<MapaGL | null>(null), [falla, setFalla] = useState(false), [listo, setListo] = useState(false);
  const cursor = useRef<Marker | null>(null), cic = useRef<Marker | null>(null);

  useEffect(() => {
    let vivo = true; setListo(false);
    const coords = r.km.map((_, i) => [r.lon[i], r.lat[i]] as [number, number]);
    const limites = coords.reduce((b, c) => b.extend(c), new LngLatBounds(coords[0], coords[0]));
    estilo().then(({ s, falla }) => {
      if (!vivo || !caja.current) return;
      setFalla(falla);
      // El recorrido va dentro del estilo desde el principio, para que se pinte entero a la primera.
      const linea = { 'line-join': 'round', 'line-cap': 'round' } as const;
      const completo: StyleSpecification = {
        ...s,
        sources: { ...s.sources, ruta: { type: 'geojson', tolerance: 1.2, data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } } }, puntos: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
        layers: [...s.layers,
          { id: 'ruta-borde', type: 'line', source: 'ruta', layout: linea, paint: { 'line-color': '#ff671f', 'line-opacity': 0.25, 'line-width': 12 } },
          { id: 'ruta', type: 'line', source: 'ruta', layout: linea, paint: { 'line-color': '#ff671f', 'line-width': 3.5 } },
          { id: 'puntos', type: 'circle', source: 'puntos', paint: { 'circle-radius': 7, 'circle-color': ['match', ['get', 'c'], 'extremo', '#fff', '#151515'], 'circle-stroke-color': ['match', ['get', 'c'], 'extremo', '#151515', '#fff'], 'circle-stroke-width': 3 } }],
      };
      let m: MapaGL;
      try { m = new MapaGL({ container: caja.current, style: completo, bounds: limites, fitBoundsOptions: { padding: 36 }, cooperativeGestures: true, attributionControl: { compact: true },
        locale: { 'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl + rueda para acercar el mapa', 'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ + rueda para acercar el mapa', 'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa', 'NavigationControl.ZoomIn': 'Acercar', 'NavigationControl.ZoomOut': 'Alejar' } }); }
      catch { setFalla(true); return; }
      mapa.current = m;
      m.addControl(new NavigationControl({ showCompass: false }), 'top-right');
      m.once('styledata', () => {
        if (!vivo) return;
        setListo(true);
      });
    });
    return () => { vivo = false; cursor.current = cic.current = null; mapa.current?.remove(); mapa.current = null; };
  }, [r]);

  useEffect(() => {
    if (!listo) return;
    const f = (k: number, c: string) => { const p = enKm(r, k); return { type: 'Feature' as const, properties: { c }, geometry: { type: 'Point' as const, coordinates: [p.lon, p.lat] } }; };
    (mapa.current?.getSource('puntos') as GeoJSONSource | undefined)?.setData({ type: 'FeatureCollection', features: [f(r.distanciaKm, 'extremo'), f(0, 'extremo'), ...puntos.map((p) => f(p.km, 'punto'))] });
  }, [listo, puntos, r]);

  const poner = (ref: typeof cursor, k: number | null, clase: string, fijo?: { lat?: number; lon?: number } | null) => {
    if (!listo || !mapa.current) return;
    if (k === null) { ref.current?.remove(); ref.current = null; return; }
    const p = fijo?.lat !== undefined && fijo.lon !== undefined ? { lat: fijo.lat, lon: fijo.lon } : enKm(r, k);
    if (!ref.current) { const el = document.createElement('div'); ref.current = new Marker({ element: el }).setLngLat([p.lon, p.lat]).addTo(mapa.current); }
    ref.current.setLngLat([p.lon, p.lat]);
    const el = ref.current.getElement(); el.classList.remove('viejo'); clase.split(' ').forEach((c) => el.classList.add(c));
  };
  useEffect(() => poner(cursor, km, 'm-cursor'), [km, listo]);
  useEffect(() => poner(cic, marcha ? marcha.km : null, marcha?.viejo ? 'm-ciclista viejo' : 'm-ciclista', marcha), [marcha?.km, marcha?.lat, marcha?.lon, marcha?.viejo, listo]);

  return <div className="mapa-marco"><div className="mapa"><div ref={caja} className="mapa-caja" role="region" aria-label={t.evento.mapa} /></div>{falla && <p className="mapa-falla">{import.meta.env.VITE_DEMO ? t.evento.mapaDemo : t.evento.mapaFalla}</p>}</div>;
}
