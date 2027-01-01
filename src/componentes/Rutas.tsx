import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../i18n/es';
import type { Evento } from '../lib/eventos';
import { diaLocal, ent, fechaCorta, horasMin } from '../lib/formato';
import { agrupar } from '../lib/rutas';
import type { Salida } from '../lib/salidas';
import type { Hito } from './MapaRutas';
const MapaRutas = lazy(() => import('./MapaRutas')), T = t.rutas;
/** El mapa pesa: se carga cuando está a punto de verse. */
function Bloque({ de, l }: { de: 'salidas' | 'eventos'; l: () => ReturnType<typeof agrupar<Hito>> }) {
  const caja = useRef<HTMLElement>(null), [ve, setVe] = useState(false); useEffect(() => { const e = caja.current; if (!e || ve) return; const o = new IntersectionObserver((x) => { if (x.some((y) => y.isIntersecting)) setVe(true); }, { rootMargin: '500px' }); o.observe(e); return () => o.disconnect(); }, [ve]);
  return <section className="rutas" ref={caja}><h2>{T.titulo[de]}</h2>{ve ? <Suspense fallback={<div className="mapa" />}><Dentro de={de} l={l} /></Suspense> : <div className="mapa" />}</section>;
}
function Dentro({ de, l }: { de: 'salidas' | 'eventos'; l: () => ReturnType<typeof agrupar<Hito>> }) { const g = useMemo(l, [l]); return <MapaRutas l={g} de={de} />; }
export function RutasSalidas({ ss }: { ss: Salida[] }) {
  const con = ss.filter((s) => s.trazo && s.resumen.distanciaKm >= 1), clave = con.map((s) => `${s.id}${s.nombre}`).join(), f = useMemo(() => () => { const m = new Map(con.map((s) => [s.id, s])); return agrupar<Hito>(con.map((s) => ({ id: s.id, a: `/salida/${s.id}`, nombre: s.nombre, fecha: fechaCorta(diaLocal(s.inicio)), cifra: `${horasMin(s.resumen.marcha)} h${Number.isNaN(s.resumen.wMedia) ? '' : `, ${ent(s.resumen.wMedia)} W`}` })), (h) => m.get(h.id)!.trazo, (h) => m.get(h.id)!.resumen.distanciaKm); }, [clave]); // eslint-disable-line react-hooks/exhaustive-deps
  return con.length ? <Bloque de="salidas" l={f} /> : null;
}
export function RutasEventos({ evs }: { evs: Evento[] }) {
  const clave = evs.map((e) => `${e.id}${e.mod ?? ''}`).join(), f = useMemo(() => () => { const m = new Map(evs.map((e) => [e.id, e])); return agrupar<Hito>(evs.map((e) => ({ id: e.id, a: `/evento/${e.id}`, nombre: e.nombre, fecha: fechaCorta(e.fecha), cifra: e.recorrido.desnivelPos !== null ? t.subida(ent(e.recorrido.desnivelPos)) : '' })), (h) => m.get(h.id)!.recorrido, (h) => m.get(h.id)!.recorrido.distanciaKm); }, [clave]); // eslint-disable-line react-hooks/exhaustive-deps
  return evs.length ? <Bloque de="eventos" l={f} /> : null;
}
