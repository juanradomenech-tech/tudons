import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { crearRecorrido, ErrorGpx, leerGpx, situar, type PuntoRecorrido, type Recorrido, type Desde, tipoDeNombre } from '@tudons/core';
import { t } from '../i18n/es';
import { ent, km1 } from '../lib/formato';
import { cuentaDesde, guardarEvento, leerEvento, nuevoId, zonaLocal, type Evento, type Modalidad } from '../lib/eventos';
import type { Dibujo } from '../componentes/Trazar';
import { Silueta } from '../componentes/Perfil';

type Err = Partial<Record<'gpx' | 'nombre' | 'fecha' | 'salida' | 'objetivo' | 'guardar', string>>;
const zonas = (() => { try { return Intl.supportedValuesOf('timeZone'); } catch { return ['Europe/Madrid']; } })();

/** Dibujar necesita el mapa de verdad; en la demostración no hay. */
const Trazar = lazy(() => import('../componentes/Trazar')), HAY_TRAZO = !import.meta.env.VITE_DEMO;
export function Formulario() {
  const { id } = useParams(), ir = useNavigate();
  const [orig, setOrig] = useState<Evento | null>(null), [listo, setListo] = useState(!id);
  const [rec, setRec] = useState<Recorrido | null>(null), [marcas, setMarcas] = useState<PuntoRecorrido[]>([]), [archivo, setArchivo] = useState(''), [leyendo, setLeyendo] = useState(false), [traza, setTraza] = useState(false), [dibujo, setDibujo] = useState<Dibujo>({ hitos: [], via: 'carretera' });
  const [f, setF] = useState({ nombre: '', fecha: '', salida: '', zona: zonaLocal(), modalidad: 'marcha' as Modalidad, desde: 'salgo' as Desde, h: '', m: '' }), [e, setE] = useState<Err>({});
  const pon = (k: keyof typeof f) => (x: { target: { value: string } }) => { setF((s) => ({ ...s, [k]: x.target.value })); setE((s) => ({ ...s, [k === 'h' || k === 'm' ? 'objetivo' : k]: undefined })); };

  useEffect(() => { document.title = `${id ? t.form.editar : t.form.crear} · ${t.app}`; if (id) leerEvento(id).then((v) => { if (v) { setOrig(v); setRec(v.recorrido); setF({ nombre: v.nombre, fecha: v.fecha, salida: v.salida, zona: v.zona, modalidad: v.modalidad, desde: cuentaDesde(v), h: v.objetivoMin ? String(Math.floor(v.objetivoMin / 60)) : '', m: v.objetivoMin ? String(v.objetivoMin % 60) : '' }); } setListo(true); }); }, [id]);

  const elegir = async (file?: File) => {
    if (!file) return;
    setLeyendo(true); setE((x) => ({ ...x, gpx: undefined }));
    try {
      const g = leerGpx(await file.text()), r = crearRecorrido(g.puntos);
      setRec(r); setArchivo(file.name); setDibujo({ hitos: [], via: 'carretera' });
      setMarcas(g.marcas.flatMap((w) => { const a = situar(r, w.lat, w.lon); return a.distanciaM < 300 ? [{ id: nuevoId(), km: a.km, tipo: tipoDeNombre(w.nombre ?? ''), nombre: w.nombre || t.punto.tipos.otro }] : []; }));
      if (g.nombre) { setF((s) => (s.nombre ? s : { ...s, nombre: g.nombre!.slice(0, 80) })); setE((s) => ({ ...s, nombre: undefined })); }
    } catch (x) { setE((s) => ({ ...s, gpx: t.form.e[x instanceof ErrorGpx ? x.codigo : 'no-es-gpx'] })); }
    setLeyendo(false);
  };

  const enviar = async (x: FormEvent) => {
    x.preventDefault();
    const conObj = f.h.trim() !== '' || f.m.trim() !== '', min = Number(f.h || 0) * 60 + Number(f.m || 0);
    const err: Err = {};
    if (!rec) err.gpx = e.gpx ?? t.form.e.gpx;
    if (!f.nombre.trim()) err.nombre = t.form.e.nombre;
    if (!f.fecha) err.fecha = t.form.e.fecha;
    if (!f.salida) err.salida = t.form.e.salida;
    if (conObj && !(Number.isInteger(min) && min >= 10 && min <= 4320)) err.objetivo = t.form.e.objetivo;
    setE(err);
    const primero = Object.keys(err)[0]; if (primero) { document.getElementById(`f-${primero}`)?.focus(); return; }
    const nuevo = rec !== orig?.recorrido;
    const puntos = [...(orig?.puntos ?? []).filter((p) => p.km <= rec!.distanciaKm), ...(nuevo ? marcas : [])].sort((a, b) => a.km - b.km);
    const v: Evento = { id: orig?.id ?? nuevoId(), nombre: f.nombre.trim(), fecha: f.fecha, salida: f.salida, zona: f.zona, modalidad: f.modalidad, desde: f.desde, objetivoMin: conObj ? min : null, recorrido: rec!, puntos, ...(orig?.nube ? { nube: orig.nube } : {}), ...(orig?.comentarios ? { comentarios: orig.comentarios } : {}), ...(orig?.ejemplo && !nuevo ? { ejemplo: true } : {}) };
    try { await guardarEvento(v); ir(`/evento/${v.id}`, { replace: true }); } catch { setE({ guardar: t.form.e.guardar }); }
  };
  if (!listo) return null;
  if (id && !orig) return <main className="hoja"><p>{t.evento.noExiste}</p><Link className="b" to="/eventos">{t.comun.volver}</Link></main>;
  const er = (k: keyof Err) => e[k] && <span className="error" id={`e-${k}`} role="alert">{e[k]}</span>;
  return (
    <main className="hoja estrecha">
      <h1>{id ? t.form.editar : t.form.crear}</h1>
      <form onSubmit={enviar} noValidate>
        <div className={`subir${rec ? ' con' : ''}`} onDragOver={(x) => x.preventDefault()} onDrop={(x) => { x.preventDefault(); elegir(x.dataTransfer.files[0]); }}>
          <div className="subir-txt"><b>{t.form.gpx}</b>
            {rec ? <p className="cifras"><span>{km1(rec.distanciaKm)} km</span>{rec.desnivelPos !== null && <span>{t.subida(ent(rec.desnivelPos))}</span>}{archivo && <span className="arch">{archivo}</span>}</p> : <p>{HAY_TRAZO ? t.trazar.ofrece : t.form.ayudaGpx}</p>}
            {orig && archivo && orig.puntos.length > 0 && <p>{t.form.aviso}</p>}
            <label className={`b ${rec ? 'sec' : ''}`}>{leyendo ? t.form.leyendo : rec ? t.form.cambiar : t.form.elegir}<input id="f-gpx" type="file" className="oculto" onChange={(x) => { elegir(x.target.files?.[0]); x.target.value = ''; }} aria-describedby="e-gpx" /></label>{HAY_TRAZO && <button type="button" className="b sec" onClick={() => setTraza(true)}>{dibujo.hitos.length ? t.trazar.seguir : t.trazar.dibujar}</button>}{er('gpx')}{HAY_TRAZO && !rec && <p className="ayuda">{t.form.ayudaGpx}</p>}{archivo === t.trazar.hecho && <p className="ayuda">{t.trazar.credito}</p>}</div>
          {rec && rec.ele.length > 0 && <Silueta r={rec} alto={110} />}
        </div>
        <label className="campo">{t.form.nombre}<input id="f-nombre" value={f.nombre} maxLength={80} onChange={pon('nombre')} aria-invalid={!!e.nombre} aria-describedby="e-nombre" />{er('nombre')}</label>
        <fieldset><legend>{t.form.modalidad}</legend><div className="opciones">{(Object.keys(t.modalidad) as Modalidad[]).map((k) => <label key={k}><input type="radio" name="mod" checked={f.modalidad === k} onChange={() => setF((s) => ({ ...s, modalidad: k }))} /><span>{t.modalidad[k]}</span></label>)}</div></fieldset>
        <div className="dos">
          <label className="campo">{t.form.fecha}<input id="f-fecha" type="date" value={f.fecha} onChange={pon('fecha')} aria-invalid={!!e.fecha} aria-describedby="e-fecha" />{er('fecha')}</label>
          <label className="campo">{t.form.salida}<input id="f-salida" type="time" value={f.salida} onChange={pon('salida')} aria-invalid={!!e.salida} aria-describedby="e-salida" />{er('salida')}</label>
        </div>
        <fieldset><legend>{t.form.objetivo}</legend><div className="tiempo"><label><input id="f-objetivo" inputMode="numeric" maxLength={2} value={f.h} onChange={pon('h')} aria-invalid={!!e.objetivo} aria-describedby="e-objetivo" />{t.form.horas}</label><label><input inputMode="numeric" maxLength={2} value={f.m} onChange={pon('m')} aria-invalid={!!e.objetivo} />{t.form.minutos}</label></div>{er('objetivo') || <span className="ayuda">{t.form.ayudaObjetivo}</span>}</fieldset>
        <fieldset><legend>{t.form.desde}</legend><div className="opciones">{(['salgo', 'oficial'] as const).map((k) => <label key={k}><input type="radio" name="desde" checked={f.desde === k} onChange={() => setF((s) => ({ ...s, desde: k }))} /><span>{t.form.desdeOp[k]}</span></label>)}</div><span className="ayuda">{t.form.desdeAyuda[f.desde]}</span></fieldset>
        <label className="campo">{t.form.zona}<select value={f.zona} onChange={pon('zona')}>{(zonas.includes(f.zona) ? zonas : [f.zona, ...zonas]).map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</select></label>
        {er('guardar')}
        <div className="acciones"><Link className="b sec" to={id ? `/evento/${id}` : '/eventos'}>{t.comun.cancelar}</Link><button className="b" disabled={leyendo}>{id ? t.form.guardar : t.form.crearBoton}</button></div>
      </form>
      {traza && <Suspense fallback={null}><Trazar dibujo={dibujo} onCerrar={(d) => { setDibujo(d); setTraza(false); }} onUsar={(r, d) => { setDibujo(d); setRec(r); setMarcas([]); setArchivo(t.trazar.hecho); setE((x) => ({ ...x, gpx: undefined })); setTraza(false); }} /></Suspense>}
    </main>
  );
}
