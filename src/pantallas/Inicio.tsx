import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { diasHasta, ent, fechaCorta, km1 } from '../lib/formato';
import { guardarEvento, leerEventos, type Evento } from '../lib/eventos';
import { crearEjemplos } from '../lib/ejemplos';
import { HAY_NUBE } from '../lib/nube';
import { alLlegar } from '../lib/cambios';
import { Guardado } from '../componentes/Guardado';
import { Seguidos } from '../componentes/Seguidos';
import { Trazo } from '../componentes/Trazo';
import { Silueta } from '../componentes/Perfil';

const cuando = (d: number) => (d === 0 ? t.inicio.hoy : d === 1 ? t.inicio.manana : t.inicio.faltan(d));
export function Inicio() {
  const [evs, setEvs] = useState<Evento[] | null>(null);
  const cargar = () => leerEventos().then(async (v) => { if (import.meta.env.VITE_DEMO && !v.length) { await Promise.all(crearEjemplos().map(guardarEvento)); v = await leerEventos(); } setEvs(v); }, () => setEvs([]));
  useEffect(() => { document.title = t.app; cargar(); return alLlegar(cargar); }, []);
  if (!evs) return null;
  const prox = evs.filter((e) => diasHasta(e.fecha) >= 0), pas = evs.filter((e) => diasHasta(e.fecha) < 0).reverse();
  const fila = (e: Evento) => (
    <li key={e.id} className="tarjeta"><Link to={`/evento/${e.id}`}>
      <span className="fecha">{fechaCorta(e.fecha)}{diasHasta(e.fecha) >= 0 && <i>{cuando(diasHasta(e.fecha))}</i>}</span>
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
      <ul className="lista">{prox.map(fila)}</ul>
      {pas.length > 0 && <><h2 className="sub">{t.inicio.pasados}</h2><ul className="lista">{pas.map(fila)}</ul></>}
    </main>
  );
}
