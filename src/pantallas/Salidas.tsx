import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { diaLocal, ent, fechaCorta, horasMin, km1 } from '../lib/formato';
import { importar, leerSalidas, type Resultado, type Salida } from '../lib/salidas';
import { ponerSalidasEjemplo } from '../lib/ejemploSalidas';
import { HAY_NUBE } from '../lib/nube';
import { alLlegar } from '../lib/cambios';
import { Guardado } from '../componentes/Guardado';
import { useSesion } from '../lib/sesion';
import { Garmin } from '../componentes/Garmin';
import { Periodos } from '../componentes/Periodos';
import { guardado, nombre, rango, recordar, valido, type Periodo } from '../lib/periodo';
import { ResumenSalidas } from '../componentes/ResumenSalidas';
import { RutasSalidas } from '../componentes/Rutas';
import { Trazo } from '../componentes/Trazo';
import { ElegirVista, Fila, useVista } from '../componentes/Vista';

/** Tarjetas que se dibujan de una vez. */
const PAG = 30;
export function Salidas() {
  const { plan } = useSesion(), [ss, setSs] = useState<Salida[] | null>(null), [res, setRes] = useState<Resultado[]>([]), [lee, setLee] = useState(false), [p, setP] = useState<Periodo>(guardado), [ver, setVer] = useState(PAG), [vista, setVista] = useVista('salidas');
  const cargar = () => leerSalidas().then(setSs, () => setSs([]));
  useEffect(() => { document.title = `${t.salidas.titulo} · ${t.app}`; cargar(); return alLlegar(cargar); }, []);
  if (!ss) return null;
  const primera = Math.min(Date.now(), ...ss.map((s) => s.inicio * 1000)), r = valido(p) ? rango(p, primera) : null, vistas = r ? ss.filter((s) => s.inicio * 1000 >= r[0] && s.inicio * 1000 < r[1]) : [];
  const cambia = (x: Periodo) => { setP(x); setVer(PAG); recordar(x); };
  const elegir = async (l: FileList | null) => { if (!l?.length || !plan.puede) return; const f = [...l]; setLee(true); setRes([]); setRes(await importar(f)); await cargar(); setLee(false); };
  const boton = !plan.puede ? <Link className="b" to={plan.tipo === 'sinCuenta' ? '/entrar' : '/perfil'}>{t.suscripcion.importar[plan.tipo === 'sinCuenta' ? 'entrar' : 'plan']}</Link> : <label className="b">{lee ? t.salidas.leyendo : t.salidas.importar}<input type="file" multiple className="oculto" disabled={lee} onChange={(e) => { elegir(e.target.files); e.target.value = ''; }} /></label>;
  return (
    <main className="hoja" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); elegir(e.dataTransfer.files); }}>
      <div className="titular"><h1>{t.salidas.titulo}</h1>{ss.length > 0 && boton}</div>
      <Guardado />
      {HAY_NUBE && <Garmin alCambiar={cargar} desde={p.tipo === 'todo' ? 0 : r?.[0] ?? 0} hasta={r?.[1] ?? 0} />}
      <ul className="resultados" role="status">{res.map((r, i) => <li key={i} className={r.mal ? 'mal' : ''}>{r.id ? <Link to={`/salida/${r.id}`}>{r.texto}</Link> : r.texto}</li>)}</ul>
      {ss.length === 0 && <section className="vacio"><h2>{t.salidas.vacioTitulo}</h2><p>{t.salidas.vacio}</p><p>{t.salidas.donde}</p><div className="acciones izq">{boton}<button className="b sec" disabled={lee} onClick={async () => { setLee(true); await ponerSalidasEjemplo(); await cargar(); setLee(false); }}>{t.salidas.ejemplo}</button></div></section>}
      {ss.length > 0 && <Periodos p={p} onP={cambia} ss={ss} primera={primera} />}
      {ss.length > 0 && r && (vistas.length ? <ResumenSalidas ss={vistas} titulo={p.tipo === 'todo' ? undefined : nombre(p, primera)} /> : <p className="sin-salidas">{t.periodo.vacio}</p>)}
      {vistas.length > 0 && <RutasSalidas ss={vistas} />}
      {vistas.length > 0 && <ElegirVista v={vista} onV={setVista} />}
      {vista === 'lista' ? <ul className="filas">{vistas.slice(0, ver).map((s) => { const r = s.resumen, km = r.distanciaKm >= 0.1; return <Fila key={s.id} a={`/salida/${s.id}`} r={s.trazo} fecha={fechaCorta(diaLocal(s.inicio))} nota={s.ejemplo ? t.inicio.ejemplo : undefined} nombre={s.nombre} v={km ? km1(r.distanciaKm) : horasMin(r.marcha)} u={km ? 'km' : 'h'}
        cifras={[km ? `${horasMin(r.marcha)} h` : '', s.trazo && r.desnivel !== null ? t.subida(ent(r.desnivel)) : '', Number.isNaN(r.wMedia) ? '' : `${ent(r.wMedia)} W`, Number.isNaN(r.fcMedia) ? '' : `${ent(r.fcMedia)} lpm`]} />; })}</ul>
      : <ul className="lista">{vistas.slice(0, ver).map((s) => { const r = s.resumen; return (
        <li key={s.id} className="tarjeta"><Link to={`/salida/${s.id}`}>
          <span className="fecha">{fechaCorta(diaLocal(s.inicio))}{r.distanciaKm >= 0.1 && <i>{horasMin(r.marcha)} h</i>}</span>
          {s.trazo ? <Trazo r={s.trazo} /> : <span className="sin-gps">{t.salidas.sinGps}</span>}
          <b className="dato">{r.distanciaKm >= 0.1 ? <>{km1(r.distanciaKm)}<small>km</small></> : <>{horasMin(r.marcha)}<small>h</small></>}</b><h2>{s.nombre}</h2>
          <p>{[s.trazo && r.desnivel !== null && t.subida(ent(r.desnivel)), !Number.isNaN(r.wMedia) && `${ent(r.wMedia)} W`, !Number.isNaN(r.fcMedia) && `${ent(r.fcMedia)} lpm`, s.ejemplo && t.inicio.ejemplo].filter(Boolean).join('. ')}</p>
        </Link></li>); })}</ul>}
      {vistas.length > ver && <div className="acciones izq ver-mas"><button className="b sec" onClick={() => setVer(ver + PAG)}>{t.salidas.verMas(vistas.length - ver)}</button></div>}
    </main>
  );
}
