import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { GeoJSONSource, GeolocateControl, LngLatBounds, Map as MapaGL, Marker, NavigationControl, type StyleSpecification } from 'maplibre-gl';
import { crearRecorrido, tramoCercano, unirTramos, VIAS, type Coord, type Hito, type Recorrido, type Via } from '@tudons/core';
import { t } from '../i18n/es';
import { leerEventos } from '../lib/eventos';
import { ent, km1 } from '../lib/formato';
import { estilo, ESTILO_CLARO } from '../lib/mapa';
import { buscarSitio, pedirTramo, tramoHecho, type Sitio } from '../lib/trazado';
import { Silueta } from './Perfil';
const T = t.trazar, MAX = 60;
export interface Dibujo { hitos: Hito[]; via: Via }
const FC = (l: Coord[][]) => ({ type: 'FeatureCollection' as const, features: l.map((c) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: c.map(([x, y]) => [x, y]) } })) });

/** Dibujar un recorrido a pantalla completa: cada toque añade un punto y la ruta sigue los caminos. */
export default function Trazar({ dibujo, onUsar, onCerrar }: { dibujo: Dibujo; onUsar: (r: Recorrido, d: Dibujo) => void; onCerrar: (d: Dibujo) => void }) {
  const dlg = useRef<HTMLDialogElement>(null), caja = useRef<HTMLDivElement>(null), mapa = useRef<MapaGL | null>(null), marcas = useRef<Marker[]>([]);
  const [hitos, setHitos] = useState<Hito[]>(dibujo.hitos), [via, setVia] = useState<Via>(dibujo.via), [atras, setAtras] = useState<Hito[][]>([]), [listo, setListo] = useState(false), [falla, setFalla] = useState(false), [vuelta, setVuelta] = useState(0), [ocupa, setOcupa] = useState(false), [mal, setMal] = useState<{ i: number; que: 'lejos' | 'red' } | null>(null);
  const [q, setQ] = useState(''), [sitios, setSitios] = useState<Sitio[] | null>(null), [busca, setBusca] = useState(false), [eb, setEb] = useState('');
  const act = useRef(hitos); act.current = hitos;
  const pon = (l: Hito[]) => { if (l.length > MAX) return; setAtras((a) => [...a.slice(-40), act.current]); setHitos(l); };
  const tramos = useMemo(() => hitos.slice(1).map((b, i) => tramoHecho(hitos[i], b, via)), [hitos, via, vuelta]), hechos = tramos.filter((x): x is Coord[] => !!x), completo = hitos.length > 1 && hechos.length === tramos.length;
  const r = useMemo(() => { if (!completo) return null; try { return crearRecorrido(unirTramos(hechos)); } catch { return null; } }, [tramos]);
  const vivos = useRef(tramos); vivos.current = tramos;

  useEffect(() => { const d = dlg.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  // Calcula los tramos que falten, de uno en uno, para no cargar el servidor.
  useEffect(() => {
    let vivo = true; setMal(null); const faltan = hitos.slice(1).map((b, i) => ({ i, a: hitos[i], b })).filter((x) => !tramoHecho(x.a, x.b, via)); if (!faltan.length) { setOcupa(false); return; } setOcupa(true);
    const h = setTimeout(async () => { for (const x of faltan) { try { await pedirTramo(x.a, x.b, via); if (!vivo) return; setVuelta((v) => v + 1); } catch (e) { if (vivo) { setMal({ i: x.i, que: (e as Error).message === 'lejos' ? 'lejos' : 'red' }); setOcupa(false); } return; } } if (vivo) setOcupa(false); }, 150);
    return () => { vivo = false; clearTimeout(h); };
  }, [hitos, via]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const evs = await leerEventos().catch(() => []), u = evs.filter((e) => !e.ejemplo).sort((a, b) => (b.mod ?? 0) - (a.mod ?? 0))[0]?.recorrido, { s, falla } = await estilo(ESTILO_CLARO); if (!vivo || !caja.current) return; setFalla(falla);
      const linea = { 'line-join': 'round', 'line-cap': 'round' } as const, ini = act.current;
      const st: StyleSpecification = { ...s, sources: { ...s.sources, trazo: { type: 'geojson', data: FC([]) } }, layers: [...s.layers, { id: 'trazo-toca', type: 'line', source: 'trazo', layout: linea, paint: { 'line-color': '#ff671f', 'line-opacity': 0.28, 'line-width': 18 } }, { id: 'trazo', type: 'line', source: 'trazo', layout: linea, paint: { 'line-color': '#e04a00', 'line-width': 5 } }] };
      let m: MapaGL;
      try { m = new MapaGL({ container: caja.current, style: st, attributionControl: { compact: true }, ...(ini.length > 1 ? { bounds: ini.reduce((b, h) => b.extend([h.lon, h.lat]), new LngLatBounds([ini[0].lon, ini[0].lat], [ini[0].lon, ini[0].lat])), fitBoundsOptions: { padding: 60 } } : ini.length ? { center: [ini[0].lon, ini[0].lat] as [number, number], zoom: 13 } : u ? { center: [u.lon[0], u.lat[0]] as [number, number], zoom: 12 } : { center: [-3.7, 40.2] as [number, number], zoom: 5 }),
        locale: { 'NavigationControl.ZoomIn': 'Acercar', 'NavigationControl.ZoomOut': 'Alejar', 'GeolocateControl.FindMyLocation': 'Ir a donde estoy', 'GeolocateControl.LocationNotAvailable': 'No se puede saber dónde estás' } }); } catch { setFalla(true); return; }
      mapa.current = m; m.doubleClickZoom.disable(); m.touchZoomRotate.disableRotation();
      m.addControl(new NavigationControl({ showCompass: false }), 'top-right'); m.addControl(new GeolocateControl({ positionOptions: { enableHighAccuracy: true }, fitBoundsOptions: { maxZoom: 14 } }), 'top-right');
      m.on('click', (e) => {
        const h = { lon: e.lngLat.lng, lat: e.lngLat.lat }, l = act.current, v = vivos.current, ya = v.every(Boolean) && v.length > 0 && m.getLayer('trazo-toca') && m.queryRenderedFeatures([[e.point.x - 8, e.point.y - 8], [e.point.x + 8, e.point.y + 8]], { layers: ['trazo-toca'] }).length > 0;
        if (ya) { const i = tramoCercano(v as Coord[][], h) + 1; pon([...l.slice(0, i), h, ...l.slice(i)]); } else pon([...l, h]);
      });
      m.once('styledata', () => vivo && setListo(true));
    })();
    return () => { vivo = false; marcas.current = []; mapa.current?.remove(); mapa.current = null; };
  }, []);

  useEffect(() => { if (listo) (mapa.current?.getSource('trazo') as GeoJSONSource | undefined)?.setData(FC(hechos)); }, [listo, tramos]);
  useEffect(() => {
    const m = mapa.current; if (!listo || !m) return; marcas.current.forEach((x) => x.remove());
    marcas.current = hitos.map((h, i) => {
      const el = document.createElement('button'), cierre = i > 0 && i === hitos.length - 1; el.type = 'button'; el.className = `hito${i === 0 ? ' sale' : cierre ? ' llega' : ''}`; el.setAttribute('aria-label', T.quitar(i + 1)); el.title = T.quitar(i + 1); let movido = false;
      const k = new Marker({ element: el, draggable: true }).setLngLat([h.lon, h.lat]).addTo(m);
      k.on('dragstart', () => { movido = true; }); k.on('dragend', () => { const p = k.getLngLat(); pon(act.current.map((x, j) => (j === i ? { lon: p.lng, lat: p.lat } : x))); });
      el.addEventListener('click', (e) => { e.stopPropagation(); if (!movido) pon(act.current.filter((_, j) => j !== i)); movido = false; }); return k;
    });
  }, [listo, hitos]);

  const buscar = async (e: FormEvent) => { e.preventDefault(); if (!q.trim() || busca) return; setBusca(true); setEb(''); setSitios(null); try { const l = await buscarSitio(q.trim()); if (l.length === 0) setEb(T.nada); else { setSitios(l); mapa.current?.flyTo({ center: [l[0].lon, l[0].lat], zoom: 13 }); } } catch { setEb(T.eBusca); } setBusca(false); };
  const ir = (s: Sitio) => { mapa.current?.flyTo({ center: [s.lon, s.lat], zoom: 14 }); setSitios(null); }, cerrar = () => onCerrar({ hitos, via });
  const un = hitos[0], fin = hitos[hitos.length - 1], cerrado = hitos.length > 2 && un.lat === fin.lat && un.lon === fin.lon;
  return <dialog ref={dlg} className="trazar" aria-labelledby="tz" onCancel={(e) => { e.preventDefault(); cerrar(); }}>
    <header><h2 id="tz">{T.titulo}</h2><button className="b sec" onClick={cerrar}>{t.comun.cerrar}</button>
      <form onSubmit={buscar} role="search"><input type="search" value={q} maxLength={100} onChange={(e) => { setQ(e.target.value); setEb(''); }} aria-label={T.busca} placeholder={T.busca} enterKeyHint="search" /><button className="b sec" disabled={busca}>{busca ? T.buscando : T.buscaB}</button></form>
      {eb && <p className="error" role="alert">{eb}</p>}{sitios && <ul className="sitios">{sitios.map((s) => <li key={s.id}><button className="s-ir" onClick={() => ir(s)}><b>{s.nombre}</b><small>{s.donde}</small></button><button className="b texto" onClick={() => { pon([...hitos, { lat: s.lat, lon: s.lon }]); ir(s); }}>{T.anade}<span className="oculto"> {s.nombre}</span></button></li>)}</ul>}</header>
    <div className="tz-mapa"><div ref={caja} className="mapa-caja" role="region" aria-label={t.evento.mapa} />{falla && <p className="mapa-falla">{T.sinMapa}</p>}</div>
    <footer><div className="opciones" role="radiogroup" aria-label={T.via}>{(Object.keys(VIAS) as Via[]).map((k) => <label key={k}><input type="radio" name="via" checked={via === k} onChange={() => setVia(k)} /><span>{T.vias[k]}</span></label>)}</div>
      <div className="tz-dato"><b>{r ? km1(r.distanciaKm) : '0'}<small>km</small></b><b>{r?.desnivelPos ? ent(r.desnivelPos) : '0'}<small>{T.sube}</small></b></div>
      <div className="tz-perfil">{r && r.ele.length > 0 && <Silueta r={r} alto={36} />}</div>
      {mal ? <p className="tz-dice error" role="alert">{T.mal[mal.que](mal.i + 1)} {mal.que === 'red' && <button className="enlace" onClick={() => setHitos([...hitos])}>{T.otra}</button>}</p> : <p className="tz-dice" role="status">{ocupa ? T.calcula : hitos.length >= MAX ? T.tope(MAX) : hitos.length > 1 ? T.ayuda : hitos.length ? T.segundo : T.primero}</p>}
      <div className="tz-mas"><button className="b sec" disabled={!atras.length} onClick={() => { setHitos(atras[atras.length - 1]); setAtras(atras.slice(0, -1)); }}>{t.comun.deshacer}</button>
        <button className="b sec" disabled={hitos.length < 2 || cerrado} onClick={() => pon([...hitos, { ...un }])}>{T.volver}</button><button className="b sec" disabled={hitos.length < 2 || hitos.length * 2 - 1 > MAX || cerrado} onClick={() => pon([...hitos, ...hitos.slice(0, -1).reverse()])}>{T.idaVuelta}</button><button className="b sec" disabled={!hitos.length} onClick={() => pon([])}>{T.vaciar}</button></div>
      <button className="b tz-usar" disabled={!r || ocupa} onClick={() => r && onUsar(r, { hitos, via })}>{T.usar}</button></footer></dialog>;
}
