import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { GeolocateControl, LngLatBounds, Map as MapaGL, Marker, NavigationControl, type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
import { t } from '../i18n/es';
import { ent, km1 } from '../lib/formato';
import { ESTILO_CLARO, estilo } from '../lib/mapa';
import { deSiempre, sitios, type Ruta } from '../lib/rutas';
const T = t.rutas;
/** Una salida o un evento, con lo justo para nombrarlo y abrirlo. */
export interface Hito { id: string; a: string; nombre: string; fecha: string; cifra: string }
const pares = (r: Ruta<Hito>['r']) => r.lat.map((y, i) => [r.lon[i], y] as [number, number]);
/** Todas las rutas a la vez, sobre el mismo mapa claro de dibujar recorridos. Cada una, una sola vez, con el número de veces si se ha repetido. */
export default function MapaRutas({ l, de }: { l: Ruta<Hito>[]; de: 'salidas' | 'eventos' }) {
  const caja = useRef<HTMLDivElement>(null), mapa = useRef<MapaGL | null>(null), [falla, setFalla] = useState(false), [listo, setListo] = useState(false), [sel, setSel] = useState<number | null>(null), [todo, setTodo] = useState(false), marcas = useRef<Marker[]>([]), clave = l.map((r) => `${r.x.id}:${r.todas.length}`).join(), cerca = useMemo(() => deSiempre(l.map((r) => r.r)), [clave]), hayLejos = cerca.some((x) => !x); // eslint-disable-line react-hooks/exhaustive-deps
  const limites = (i: number | null, ver: boolean) => { const c = l.filter((_, k) => (i !== null ? k === i : ver || cerca[k])).flatMap((r) => pares(r.r)); return c.reduce((b, p) => b.extend(p), new LngLatBounds(c[0], c[0])); }, suave = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500);
  const datos = () => ({ type: 'FeatureCollection' as const, features: l.map((r, i) => ({ type: 'Feature' as const, id: i, properties: { i, n: r.todas.length }, geometry: { type: 'LineString' as const, coordinates: pares(r.r) } })) });
  useEffect(() => {
    let vivo = true; estilo(ESTILO_CLARO).then(({ s, falla: f }) => {
      if (!vivo || !caja.current) return; setFalla(f); const lin = { 'line-join': 'round', 'line-cap': 'round' } as const, ancho = (a: number, b: number) => ['interpolate', ['linear'], ['get', 'n'], 1, a, 10, b] as never, nada = ['==', ['get', 'i'], -1] as never;
      const st: StyleSpecification = { ...s, sources: { ...s.sources, rutas: { type: 'geojson', tolerance: 0.8, data: datos() } }, layers: [...s.layers,
        { id: 'r-borde', type: 'line', source: 'rutas', layout: lin, paint: { 'line-color': '#fff', 'line-width': ancho(5.5, 8), 'line-opacity': 0.75 } }, { id: 'r', type: 'line', source: 'rutas', layout: lin, paint: { 'line-color': '#ff671f', 'line-width': ancho(2.5, 5), 'line-opacity': 0.9 } },
        { id: 's-borde', type: 'line', source: 'rutas', filter: nada, layout: lin, paint: { 'line-color': '#fff', 'line-width': 10 } }, { id: 's', type: 'line', source: 'rutas', filter: nada, layout: lin, paint: { 'line-color': '#111', 'line-width': 5 } },
        { id: 'r-toca', type: 'line', source: 'rutas', layout: lin, paint: { 'line-color': '#000', 'line-opacity': 0, 'line-width': 26 } }] };
      let m: MapaGL; try { m = new MapaGL({ container: caja.current, style: st, bounds: limites(null, false), fitBoundsOptions: { padding: 34 }, cooperativeGestures: true, attributionControl: { compact: true }, locale: t.mapaTextos }); } catch { setFalla(true); return; }
      mapa.current = m; m.addControl(new NavigationControl({ showCompass: false }), 'top-right'); m.addControl(new GeolocateControl({ positionOptions: { enableHighAccuracy: true }, fitBoundsOptions: { maxZoom: 13 } }), 'top-right');
      // Si varias pasan por ahí, cada toque enseña la siguiente.
      m.on('click', (e) => { const q = [...new Set(m.queryRenderedFeatures(e.point, { layers: ['r-toca'] }).map((x) => x.properties.i as number))].sort((a, b) => a - b); setSel((v) => (q.length ? q[(v === null ? 0 : q.indexOf(v) + 1) % q.length] : null)); });
      m.once('styledata', () => { if (vivo) setListo(true); });
    }); return () => { vivo = false; marcas.current = []; mapa.current?.remove(); mapa.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const antes = useRef(clave); useEffect(() => { const m = mapa.current; if (!listo || !m) return; if (antes.current !== clave) { antes.current = clave; setSel(null); setTodo(false); (m.getSource('rutas') as GeoJSONSource | undefined)?.setData(datos()); m.fitBounds(limites(null, false), { padding: 34, duration: suave() }); }
    marcas.current.forEach((x) => x.remove()); const rep = l.flatMap((r, i) => (r.todas.length > 1 ? [{ r, i }] : [])).sort((a, b) => b.r.todas.length - a.r.todas.length), ps = sitios(rep.map((x) => x.r.r));
    marcas.current = rep.map(({ r, i }, k) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'm-veces'; b.dataset.i = String(i); b.textContent = String(r.todas.length); b.setAttribute('aria-label', `${r.x.nombre}, ${T.veces(r.todas.length)}`); b.onclick = (e) => { e.stopPropagation(); setSel((v) => (v === i ? null : i)); }; return new Marker({ element: b }).setLngLat([ps[k].lon, ps[k].lat]).addTo(m); }); }, [listo, clave]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const m = mapa.current; if (!listo || !m) return; const f = ['==', ['get', 'i'], sel ?? -1] as never; for (const c of ['s-borde', 's']) m.setFilter(c, f); for (const c of ['r', 'r-borde']) m.setPaintProperty(c, 'line-opacity', sel === null ? (c === 'r' ? 0.9 : 0.75) : 0.3); marcas.current.forEach((x) => x.getElement().toggleAttribute('data-sel', x.getElement().dataset.i === String(sel))); }, [sel, listo, clave]);
  const r = sel === null ? null : l[sel], tot = l.reduce((a, x) => a + x.todas.length, 0), otra = () => { const v = !todo; setTodo(v); setSel(null); mapa.current?.fitBounds(limites(null, v), { padding: 34, duration: suave() }); };
  return <><p className="ayuda">{T.cuenta(l.length, tot, de)}</p><div className="mapa"><div ref={caja} className="mapa-caja" role="region" aria-label={T.titulo[de]} />{hayLejos && <button type="button" className="ru-todo" onClick={otra}>{todo ? T.cerca : T.lejos}</button>}</div>{falla && <p className="mapa-falla">{import.meta.env.VITE_DEMO ? t.evento.mapaDemo : t.evento.mapaFalla}</p>}
    <div className="ru-info" aria-live="polite">{r ? <><h3>{r.x.nombre}</h3><p>{km1(r.km)} km{r.todas.length > 1 ? `, ${T.veces(r.todas.length)}` : ''}</p><ul>{r.todas.slice(0, 5).map((x) => <li key={x.id}><Link to={x.a}>{x.fecha}</Link><span>{x.cifra}</span></li>)}</ul>{r.todas.length > 5 && <p className="ayuda">{T.mas(ent(r.todas.length - 5))}</p>}</> : <p className="ayuda">{T.toca}</p>}</div></>;
}
