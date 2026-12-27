import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { diasHasta, ent, fechaLarga, km1 } from '../lib/formato';
import { guardarEvento, leerEventos, type Evento } from '../lib/eventos';
import { crearEjemplos } from '../lib/ejemplos';
import { Silueta } from '../componentes/Perfil';

const cuando = (d: number) => (d === 0 ? t.inicio.hoy : d === 1 ? t.inicio.manana : t.inicio.faltan(d));
export function Inicio() {
  const [evs, setEvs] = useState<Evento[] | null>(null);
  const cargar = () => leerEventos().then(async (v) => { if (import.meta.env.VITE_DEMO && !v.length) { await Promise.all(crearEjemplos().map(guardarEvento)); v = await leerEventos(); } setEvs(v); }, () => setEvs([]));
  useEffect(() => { document.title = t.app; cargar(); }, []);
  if (!evs) return null;
  const prox = evs.filter((e) => diasHasta(e.fecha) >= 0), pas = evs.filter((e) => diasHasta(e.fecha) < 0).reverse();
  const fila = (e: Evento, primero: boolean) => (
    <li key={e.id} className={primero ? 'fila primera' : 'fila'}><Link to={`/evento/${e.id}`}>
      <div className="fila-txt"><h2>{e.nombre}</h2><p className="cuando"><span>{fechaLarga(e.fecha)}</span>{diasHasta(e.fecha) >= 0 && <b className="faltan">{cuando(diasHasta(e.fecha))}</b>}</p>
        <p className="cifras"><span>{km1(e.recorrido.distanciaKm)} km</span>{e.recorrido.desnivelPos !== null && <span>{t.subida(ent(e.recorrido.desnivelPos))}</span>}{e.ejemplo && <span className="ej">{t.inicio.ejemplo}</span>}</p></div>
      {e.recorrido.ele.length > 0 && <Silueta r={e.recorrido} alto={primero ? 150 : 74} />}
    </Link></li>);
  const ejemplos = async () => { await Promise.all(crearEjemplos().map(guardarEvento)); cargar(); };
  return (
    <main className="hoja">
      <div className="titular"><h1>{t.inicio.titulo}</h1>{evs.length > 0 && <Link className="b" to="/nuevo">{t.inicio.crear}</Link>}</div>
      {evs.length === 0 && <section className="vacio"><h2>{t.inicio.vacioTitulo}</h2><p>{t.inicio.vacio}</p><div className="acciones izq"><Link className="b" to="/nuevo">{t.inicio.crear}</Link><button className="b sec" onClick={ejemplos}>{t.inicio.ejemplos}</button></div></section>}
      <ul className="lista">{prox.map((e, i) => fila(e, i === 0))}</ul>
      {pas.length > 0 && <><h2 className="sub">{t.inicio.pasados}</h2><ul className="lista">{pas.map((e) => fila(e, false))}</ul></>}
    </main>
  );
}
