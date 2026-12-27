import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { diaLocal, ent, fechaCorta, horasMin, km1 } from '../lib/formato';
import { importar, leerSalidas, type Resultado, type Salida } from '../lib/salidas';
import { ponerSalidasEjemplo } from '../lib/ejemploSalidas';
import { HAY_NUBE } from '../lib/nube';
import { alLlegar } from '../lib/cambios';
import { Guardado } from '../componentes/Guardado';
import { Garmin } from '../componentes/Garmin';
import { ResumenSalidas } from '../componentes/ResumenSalidas';
import { Trazo } from '../componentes/Trazo';

/** Horas en marcha de las últimas 8 semanas, de lunes a domingo. */
function semanas(ss: Salida[]) {
  const l = new Date(); l.setHours(0, 0, 0, 0); l.setDate(l.getDate() - ((l.getDay() + 6) % 7));
  return Array.from({ length: 8 }, (_, i) => {
    const a = new Date(l), b = new Date(l); a.setDate(l.getDate() - 7 * (7 - i)); b.setDate(l.getDate() - 7 * (6 - i));
    return { ini: a.getTime() / 1000, seg: ss.filter((s) => s.inicio >= a.getTime() / 1000 && s.inicio < b.getTime() / 1000).reduce((q, s) => q + s.resumen.marcha, 0) };
  });
}
export function Salidas() {
  const [ss, setSs] = useState<Salida[] | null>(null), [res, setRes] = useState<Resultado[]>([]), [lee, setLee] = useState(false);
  const cargar = () => leerSalidas().then(setSs, () => setSs([]));
  useEffect(() => { document.title = `${t.salidas.titulo} · ${t.app}`; cargar(); return alLlegar(cargar); }, []);
  const sem = useMemo(() => semanas(ss ?? []), [ss]), tope = Math.max(1, ...sem.map((s) => s.seg));
  if (!ss) return null;
  const elegir = async (l: FileList | null) => { if (!l?.length) return; const f = [...l]; setLee(true); setRes([]); setRes(await importar(f)); await cargar(); setLee(false); };
  const boton = <label className="b">{lee ? t.salidas.leyendo : t.salidas.importar}<input type="file" multiple className="oculto" disabled={lee} onChange={(e) => { elegir(e.target.files); e.target.value = ''; }} /></label>;
  return (
    <main className="hoja" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); elegir(e.dataTransfer.files); }}>
      <div className="titular"><h1>{t.salidas.titulo}</h1>{ss.length > 0 && boton}</div>
      <Guardado />
      {HAY_NUBE && <Garmin alCambiar={cargar} />}
      <ul className="resultados" role="status">{res.map((r, i) => <li key={i} className={r.mal ? 'mal' : ''}>{r.id ? <Link to={`/salida/${r.id}`}>{r.texto}</Link> : r.texto}</li>)}</ul>
      {ss.length === 0 && <section className="vacio"><h2>{t.salidas.vacioTitulo}</h2><p>{t.salidas.vacio}</p><p>{t.salidas.donde}</p><div className="acciones izq">{boton}<button className="b sec" disabled={lee} onClick={async () => { setLee(true); await ponerSalidasEjemplo(); await cargar(); setLee(false); }}>{t.salidas.ejemplo}</button></div></section>}
      {ss.length > 1 && <ResumenSalidas ss={ss} />}
      {ss.length > 1 && <section className="semanas"><h2>{t.salidas.semanas}</h2><ol>{sem.map((s) => { const [, m, d] = diaLocal(s.ini).split('-'); return <li key={s.ini} aria-label={`${t.salidas.semanaDe(fechaCorta(diaLocal(s.ini)))}: ${horasMin(s.seg)} h`}><b>{s.seg ? horasMin(s.seg) : ''}</b><span style={{ ['--v' as string]: `${(s.seg / tope) * 100}%` }} /><small>{Number(d)}/{Number(m)}</small></li>; })}</ol></section>}
      <ul className="lista">{ss.map((s) => { const r = s.resumen; return (
        <li key={s.id} className="tarjeta"><Link to={`/salida/${s.id}`}>
          <span className="fecha">{fechaCorta(diaLocal(s.inicio))}{r.distanciaKm >= 0.1 && <i>{horasMin(r.marcha)} h</i>}</span>
          {s.trazo ? <Trazo r={s.trazo} /> : <span className="sin-gps">{t.salidas.sinGps}</span>}
          <b className="dato">{r.distanciaKm >= 0.1 ? <>{km1(r.distanciaKm)}<small>km</small></> : <>{horasMin(r.marcha)}<small>h</small></>}</b><h2>{s.nombre}</h2>
          <p>{[s.trazo && r.desnivel !== null && t.subida(ent(r.desnivel)), !Number.isNaN(r.wMedia) && `${ent(r.wMedia)} W`, !Number.isNaN(r.fcMedia) && `${ent(r.fcMedia)} lpm`, s.ejemplo && t.inicio.ejemplo].filter(Boolean).join('. ')}</p>
        </Link></li>); })}</ul>
    </main>
  );
}
