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
import { ResumenEventos } from '../componentes/ResumenEventos';
import { Seguidos } from '../componentes/Seguidos';
import { RutasEventos } from '../componentes/Rutas';
import { Trazo } from '../componentes/Trazo';
import { ElegirVista, Fila, useVista } from '../componentes/Vista';
import { Silueta } from '../componentes/Perfil';

const cuando = (d: number) => (d === 0 ? t.inicio.hoy : d === 1 ? t.inicio.manana : t.inicio.faltan(d));
export function Inicio() {
  const [evs, setEvs] = useState<Evento[] | null>(null), [hechos, setHechos] = useState<ReadonlySet<string>>(new Set()), [vista, setVista] = useVista('eventos');
  const cargar = () => leerEventos().then(async (v) => { if (import.meta.env.VITE_DEMO && !v.length) { await Promise.all(crearEjemplos().map(guardarEvento)); v = await leerEventos(); } setHechos(await hechosHoy(v)); setEvs(v); }, () => setEvs([]));
  useEffect(() => { document.title = t.app; cargar(); return alLlegar(cargar); }, []);
  if (!evs) return null;
  const { proximos, realizados } = repartir(evs, hoyIso(), hechos);
  const falta = (e: Evento) => (diasHasta(e.fecha) >= 0 ? (hechos.has(e.id) ? t.inicio.hechoHoy : cuando(diasHasta(e.fecha))) : ''), subida = (e: Evento) => (e.recorrido.desnivelPos !== null ? t.subida(ent(e.recorrido.desnivelPos)) : '');
  const grupo = (l: Evento[]) => (vista === 'lista' ? <ul className="filas eventos">{l.map((e) => <Fila key={e.id} a={`/evento/${e.id}`} r={e.recorrido} fecha={fechaCorta(e.fecha)} nota={e.ejemplo ? t.inicio.ejemplo : undefined} nombre={e.nombre} cifras={[falta(e), subida(e)]} v={km1(e.recorrido.distanciaKm)} u="km" />)}</ul> : <ul className="lista">{l.map(tarjeta)}</ul>);
  const tarjeta = (e: Evento) => (
    <li key={e.id} className="tarjeta"><Link to={`/evento/${e.id}`}>
      <span className="fecha">{fechaCorta(e.fecha)}{falta(e) && <i>{falta(e)}</i>}</span>
      <Trazo r={e.recorrido} />
      <b className="dato">{km1(e.recorrido.distanciaKm)}<small>km</small></b>
      <h2>{e.nombre}</h2>
      <p>{[subida(e), e.ejemplo && t.inicio.ejemplo].filter(Boolean).join('. ')}</p>
      {e.recorrido.ele.length > 0 && <Silueta r={e.recorrido} alto={64} />}
    </Link></li>);
  const ejemplos = async () => { await Promise.all(crearEjemplos().map(guardarEvento)); cargar(); };
  return (
    <main className="hoja">
      <div className="titular"><h1>{t.inicio.titulo}</h1>{evs.length > 0 && <Link className="b" to="/nuevo">{t.inicio.crear}</Link>}</div>
      {evs.length === 0 && <section className="vacio"><h2>{t.inicio.vacioTitulo}</h2><p>{t.inicio.vacio}</p><div className="acciones izq"><Link className="b" to="/nuevo">{t.inicio.crear}</Link><button className="b sec" onClick={ejemplos}>{t.inicio.ejemplos}</button></div></section>}
      <Guardado />
      {HAY_NUBE && <Seguidos />}
      {evs.length > 0 && <ResumenEventos proximos={proximos} realizados={realizados} />}
      {evs.length > 0 && <RutasEventos evs={[...proximos, ...realizados]} />}
      {evs.length > 0 && <ElegirVista v={vista} onV={setVista} />}
      {evs.length > 0 && <section className="grupo"><h2>{t.inicio.proximos}</h2>{proximos.length > 0 ? grupo(proximos) : <p>{t.inicio.sinProximos}</p>}</section>}
      {realizados.length > 0 && <section className="grupo"><h2>{t.inicio.realizados}</h2>{grupo(realizados)}</section>}
    </main>
  );
}
