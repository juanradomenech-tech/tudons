import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { diasHasta, ent, fechaCorta, hoyIso, km1 } from '../lib/formato';
import { guardarEvento, leerEventos, repartir, type Evento } from '../lib/eventos';
import { hechosHoy } from '../lib/realizado';
import { crearEjemplos } from '../lib/ejemplos';
import { HAY_NUBE } from '../lib/nube';
import { alLlegar } from '../lib/cambios';
import { Guardado } from '../componentes/Guardado';
import { Seguidos } from '../componentes/Seguidos';
import { Trazo } from '../componentes/Trazo';
import { Silueta } from '../componentes/Perfil';

const cuando = (d: number) => (d === 0 ? t.inicio.hoy : d === 1 ? t.inicio.manana : t.inicio.faltan(d));
export function Inicio() {
  const [evs, setEvs] = useState<Evento[] | null>(null), [hechos, setHechos] = useState<ReadonlySet<string>>(new Set());
  const cargar = () => leerEventos().then(async (v) => { if (import.meta.env.VITE_DEMO && !v.length) { await Promise.all(crearEjemplos().map(guardarEvento)); v = await leerEventos(); } setHechos(await hechosHoy(v)); setEvs(v); }, () => setEvs([]));
  useEffect(() => { document.title = t.app; cargar(); return alLlegar(cargar); }, []);
  if (!evs) return null;
  const { proximos, realizados } = repartir(evs, hoyIso(), hechos);
  const fila = (e: Evento) => (
    <li key={e.id} className="tarjeta"><Link to={`/evento/${e.id}`}>
      <span className="fecha">{fechaCorta(e.fecha)}{diasHasta(e.fecha) >= 0 && <i>{hechos.has(e.id) ? t.inicio.hechoHoy : cuando(diasHasta(e.fecha))}</i>}</span>
      <Trazo r={e.recorrido} />
      <b className="dato">{km1(e.recorrido.distanciaKm)}<small>km</small></b>
      <h2>{e.nombre}</h2>
      <p>{[e.recorrido.desnivelPos !== null && t.subida(ent(e.recorrido.desnivelPos)), e.ejemplo && t.inicio.ejemplo].filter(Boolean).join('. ')}</p>
      {e.recorrido.ele.length > 0 && <Silueta r={e.recorrido} alto={64} />}
    </Link></li>);
  const ejemplos = async () => { await Promise.all(crearEjemplos().map(guardarEvento)); cargar(); };
  return (
    <main className="hoja">
      <div className="titular"><h1>{t.inicio.titulo}</h1>{evs.length > 0 && <Link className="b" to="/nuevo">{t.inicio.crear}</Link>}</div>
      {evs.length === 0 && <section className="vacio"><h2>{t.inicio.vacioTitulo}</h2><p>{t.inicio.vacio}</p><div className="acciones izq"><Link className="b" to="/nuevo">{t.inicio.crear}</Link><button className="b sec" onClick={ejemplos}>{t.inicio.ejemplos}</button></div></section>}
      <Guardado />
      {HAY_NUBE && <Seguidos />}
      {evs.length > 0 && <section className="grupo"><h2>{t.inicio.proximos}</h2>{proximos.length > 0 ? <ul className="lista">{proximos.map(fila)}</ul> : <p>{t.inicio.sinProximos}</p>}</section>}
      {realizados.length > 0 && <section className="grupo"><h2>{t.inicio.realizados}</h2><ul className="lista">{realizados.map(fila)}</ul></section>}
    </main>
  );
}
