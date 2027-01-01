import { comparteArchivo, enviarArchivo } from '../lib/nativo';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { buscarPuertos, crearGpx, enKm, horaDePaso, META, repartirTiempo, segundosHastaCorte, type PuntoRecorrido } from '@tudons/core';
import { Comentarios } from '../componentes/Comentarios';
import { vivos } from '../lib/comentarios';
import { HAY_NUBE } from '../lib/nube';
import { alLlegar } from '../lib/cambios';
import { t } from '../i18n/es';
import { crono, duracion, ent, fechaLarga, horasMin, horaZona, hoyIso, km1, pct } from '../lib/formato';
import { borrarEvento, cuentaDesde, guardarEvento, leerEvento, nuevoId, type Evento, quitarComentarioEvento } from '../lib/eventos';
import { useSimulacion } from '../lib/useSimulacion';
import { Perfil } from '../componentes/Perfil';
import { FormPunto } from '../componentes/FormPunto';
import { ComoFue } from '../componentes/ComoFue';
import { pasosDelDirecto, useHecho } from '../lib/realizado';
import { duracionHabla } from '../lib/pasos';
import { enElKm, Franja, Meteo, PieFranja, usePorZonas } from '../componentes/Meteo';
import { Comida, useComida } from '../componentes/Comida';
import { FranjaComida } from '../componentes/FranjaComida';
import { PreparacionEvento } from '../componentes/Preparacion';
import { Previo } from '../componentes/Previo';
import { Ritmo } from '../componentes/Ritmo';
import { Lugares } from '../componentes/Lugares';
import { Dato } from '../componentes/Dato';
import { Dialogo } from '../componentes/Dialogo';
import { IconoTipo } from '../componentes/Iconos';
const Mapa = lazy(() => import('../componentes/Mapa'));

const COMPARTE = comparteArchivo(new File([''], 'recorrido.gpx', { type: 'application/gpx+xml' }));
export function Detalle() {
  const { id } = useParams(), [ev, setEv] = useState<Evento | null | undefined>();
  useEffect(() => { let vivo = true; const lee = () => leerEvento(id!).then((v) => { if (!vivo) return; setEv((x) => (x && v && x.mod === v.mod ? x : v ?? null)); if (v) document.title = `${v.nombre} · ${t.app}`; }, () => vivo && setEv(null)); setEv(undefined); lee(); const baja = alLlegar(lee); return () => { vivo = false; baja(); }; }, [id]);
  if (ev === undefined) return null;
  if (ev === null) return <main className="hoja"><p>{t.evento.noExiste}</p><Link className="b" to="/eventos">{t.comun.volver}</Link></main>;
  return <Vista key={ev.id} ev={ev} setEv={setEv} />;
}

function Vista({ ev, setEv }: { ev: Evento; setEv: (e: Evento) => void }) {
  const ir = useNavigate(), r = ev.recorrido;
  const [km, setKm] = useState<number | null>(null), [punto, setPunto] = useState<PuntoRecorrido | 'nuevo' | null>(null), [borrar, setBorrar] = useState(false), [simula, setSimula] = useState(false), [fallo, setFallo] = useState(false), [lug, setLug] = useState(false),
    // Los botones salen al tocar el perfil, no al pasar por la lista: moverían la fila que se va a pulsar.
    [elige, setElige] = useState(false);
  const puertos = useMemo(() => buscarPuertos(r), [r]);
  const tiempo = useMemo(() => (ev.objetivoMin ? repartirTiempo(r, ev.objetivoMin * 60) : null), [r, ev.objetivoMin]);
  const sim = useSimulacion(ev, simula), d = sim.dir;
  const hecho = useHecho(ev), directo = useMemo(() => pasosDelDirecto(ev), [ev]), pasos = hecho ? hecho.x.pasos : directo, h = (ms: number) => horaZona(ms, ev.zona);
  /** Hora real y, debajo, la que tocaba. */
  const real = (id: string) => pasos.find((p) => p.ids.includes(id)), fila = (id: string) => { const p = real(id); return p && <><b>{h(p.t)}</b>{p.objetivo !== null && <small>{t.fue.previsto(h(p.objetivo))}</small>}</>; };
  const difer = (id: string) => { const p = real(id); return p && p.dif !== null && <small className={Math.abs(p.dif) < 15 ? '' : p.dif > 0 ? 'justo' : 'bien'}>{Math.abs(p.dif) < 15 ? t.fue.clavado : t.fue.vas(duracionHabla(p.dif), p.dif > 0)}</small>; };
  const mt = usePorZonas(ev, !hecho && !ev.ejemplo);
  const comida = useComida(ev, mt), come = !hecho && !ev.ejemplo && ev.fecha >= hoyIso() && !directo.length ? comida : null;
  const franja = mt && <Franja z={mt} dist={r.distanciaKm} zona={ev.zona} km={km} onKm={setKm} />;
  const marcha = simula && d ? { km: d.km, viejo: d.estado === 'sinSenal' } : null;

  const guardar = async (n: Evento) => { try { const u = await leerEvento(n.id); await guardarEvento({ ...n, nube: u ? u.nube : n.nube, comentarios: u ? u.comentarios : n.comentarios }); setEv((await leerEvento(n.id)) ?? n); setFallo(false); } catch { setFallo(true); } };
  const ponPuntos = (puntos: PuntoRecorrido[]) => { setPunto(null); guardar({ ...ev, puntos: puntos.sort((a, b) => a.km - b.km) }); };
  const duplicar = async () => { const c = { ...ev, nube: undefined, comentarios: undefined, id: nuevoId(), nombre: t.evento.copia(ev.nombre) }; try { await guardarEvento(c); ir(`/evento/${c.id}/editar`); } catch { setFallo(true); } };
  const exportar = () => {
    enviarArchivo(new File([crearGpx(ev.nombre, r, ev.puntos, (k) => enKm(r, k))], `${ev.nombre.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'recorrido'}.gpx`, { type: 'application/gpx+xml' })).catch(() => setFallo(true));
  };
  const mueve = (d: number) => setKm((k) => Math.min(r.distanciaKm, Math.max(0, Math.round(((k ?? 0) + d) * 10) / 10)));
  const paso = (k: number) => { if (!tiempo) return null; const h = horaDePaso(ev.salida, tiempo(k)); return <><b>{h.hora}</b>{h.dia > 0 && <small> {t.evento.dia(h.dia)}</small>}</>; };
  /** Segundos desde la salida hasta un punto: los reales si ya se ha hecho; si no, los del objetivo. */
  const lleva = (id: string, k: number) => { const p = real(id); return hecho ? (p ? (p.t - hecho.x.salio) / 1000 : 0) : tiempo && !p ? tiempo(k) : 0; };
  const tardo = (id: string, k: number) => { const s = lleva(id, k); return s > 0 ? <b>{horasMin(s)}</b> : null; };
  /** Velocidad media desde la salida hasta un punto. */
  const media = (id: string, k: number) => { const s = lleva(id, k); return s > 0 && k > 0 ? <><b>{km1(k / (s / 3600))}</b><small>km/h</small></> : null; }, conVel = !!hecho || !!tiempo;
  const hora = tiempo && !hecho ? (k: number) => horaDePaso(ev.salida, tiempo(k)).hora : undefined;
  const margen = (p: PuntoRecorrido) => { const c = segundosHastaCorte(ev.salida, p); return c === null || !tiempo ? null : c - tiempo(p.km); };
  const prox = d && ([...ev.puntos, { id: 'meta', km: r.distanciaKm, nombre: t.evento.metaPunto }].find((p) => p.km > d.km + 0.05));
  const porSubir = (desde: number) => { let s = 0; const n = r.km.length; for (let i = Math.max(1, Math.ceil((desde / r.distanciaKm) * (n - 1))); i < n; i++) s += Math.max(0, r.ele[i] - r.ele[i - 1]); return s; };

  return (
    <main className="evento">
      <header className="cab">
        <Link to="/" className="atras">{t.comun.volver}</Link>
        <p className="etiqueta">{t.modalidad[ev.modalidad]}</p>
        <h1>{ev.nombre}</h1>
        <p className="entradilla">{fechaLarga(ev.fecha)}. {t.evento.salida(ev.salida)}.{ev.ejemplo ? ` ${t.inicio.ejemplo}.` : ''}</p>
        <dl className="datos">
          <Dato n={t.evento.km} v={km1(r.distanciaKm)} u="km" />
          {r.desnivelPos !== null && <Dato n={t.evento.desnivel} v={ent(r.desnivelPos)} u="m" />}
          {r.ele.length > 0 && <Dato n={t.evento.puertos} v={puertos.length} />}
          <Dato n={t.evento.objetivo} v={ev.objetivoMin ? `${Math.floor(ev.objetivoMin / 60)}:${String(ev.objetivoMin % 60).padStart(2, '0')}` : <Link to="editar">{t.evento.sinObjetivo}</Link>} u={ev.objetivoMin ? 'h' : undefined} />
        </dl>
      </header>
      {hecho ? <><ComoFue ev={ev} h={hecho} km={km} onKm={setKm} />{!hecho.s.ejemplo && <PreparacionEvento s={hecho.s} />}</> : hecho === null && ev.fecha <= hoyIso() && !ev.ejemplo && <section className="banda como-fue"><h2>{t.fue.titulo}</h2><p>{directo.length ? t.fue.esperaD : t.fue.espera}</p><Link className="b sec" to="/salidas">{t.fue.irSalidas}</Link></section>}
      {!hecho && !ev.ejemplo && ev.fecha >= hoyIso() && !directo.length && <Previo ev={ev} />}
      {!hecho && !ev.ejemplo && ev.fecha >= hoyIso() && !directo.length && <Ritmo ev={ev} onObjetivo={(objetivoMin) => guardar({ ...ev, objetivoMin })} onKm={(k) => { setKm(k); document.querySelector('.perfil')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }} />}
      {!hecho && !ev.ejemplo && <Meteo ev={ev} />}
      {come && <Comida ev={ev} m={come} onBuscar={() => setLug(true)} onKm={(k) => { setKm(k); document.querySelector('.perfil')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }} />}
      {HAY_NUBE && <section className="banda compartir"><h2>{t.directo.titulo}</h2><p>{t.directo.ofrece}</p><Link className="b" to={ev.nube ? `/directo/${ev.nube}` : `/evento/${ev.id}/directo`}>{ev.nube ? t.directo.abrir : t.directo.compartir}</Link></section>}
      {!!vivos(ev.comentarios).length && <section className="banda"><h2>{t.comentarios.titulo}</h2><Comentarios l={ev.comentarios} onQuita={async (k) => { await quitarComentarioEvento(ev.id, k); setEv((await leerEvento(ev.id)) ?? ev); }} /></section>}
      {fallo && <p className="error hueco" role="alert">{t.form.e.guardar}</p>}

      <section className="banda" aria-label={t.evento.perfil}>
        <Perfil r={r} puntos={ev.puntos} km={km} onKm={(k) => { setKm(k); setElige(true); }} marcha={marcha} onPunto={setPunto} pie={come ? <FranjaComida p={come.p} dist={r.distanciaKm} km={km} onKm={setKm} hora={(s) => horaDePaso(ev.salida, s).hora}>{franja}{mt && <PieFranja z={mt} />}</FranjaComida> : mt && <>{franja}<PieFranja z={mt} /></>} lee={mt ? (k) => enElKm(mt, k, ev.zona) : undefined} hora={hora} lleva={hora && ((k) => horasMin(tiempo!(k)))} />
        {hora && <details className="ver-t horas-km"><summary>{t.evento.horasKm}</summary><ol>{Array.from({ length: Math.floor(r.distanciaKm) + 1 }, (_, k) => k).map((k) => <li key={k}><span>km {k}</span><b>{horasMin(tiempo!(k))}</b><span>{hora(k)}</span></li>)}{r.distanciaKm % 1 > 0.05 && <li><span>{t.evento.metaPunto}</span><b>{horasMin(tiempo!(r.distanciaKm))}</b><span>{hora(r.distanciaKm)}</span></li>}</ol></details>}
        {!simula && elige && km !== null && <div className="aqui"><button className="b sec" aria-label={t.evento.menos} onClick={() => mueve(-0.1)}>−100 m</button><button className="b" onClick={() => setPunto('nuevo')}>{t.evento.ponAqui(km1(km))}</button><button className="b sec" aria-label={t.evento.mas} onClick={() => mueve(0.1)}>+100 m</button></div>}
        {!simula ? <button className="b sec" onClick={() => { setKm(null); setSimula(true); }}>{t.sim.abrir}</button> : d && (
          <div className="sim" data-estado={d.estado}>
            <div className="sim-cab"><p className="estado" role="status"><i />{t.sim[d.estado]}</p><p className="edad">{d.estado === 'sinSenal' ? t.sim.hace(duracion(d.antiguedad)) : d.estado === 'meta' ? duracion(d.seg) : t.sim.ahora}</p></div>
            <dl className="datos">
              <Dato n={t.sim.recorrido} v={km1(d.km)} u="km" /><Dato n={t.sim.faltan} v={km1(r.distanciaKm - d.km)} u="km" />
              <Dato n={t.sim.media} v={km1(d.seg ? d.km / (d.seg / 3600) : 0)} u="km/h" />{r.ele.length > 0 && <Dato n={t.sim.sube} v={ent(porSubir(d.km))} u="m" />}
            </dl>
            {prox && <p className="prox">{t.sim.proximo}: <b>{prox.nombre}</b>, {t.sim.a(km1(prox.km - d.km))}</p>}
            <div className="sim-pie">
              <fieldset className="mini"><legend className="oculto">{t.sim.velocidad}</legend><div className="opciones">{[60, 300, 900].map((v) => <label key={v}><input type="radio" name="vel" checked={sim.rapidez === v} onChange={() => sim.setRapidez(v)} /><span>×{v}</span></label>)}</div></fieldset>
              <button className="b sec" onClick={() => (d.estado === 'meta' ? sim.reiniciar() : sim.setCorre(!sim.corre))}>{d.estado === 'meta' ? t.sim.otraVez : sim.corre ? t.sim.pausar : t.sim.seguir}</button>
              <button className="b texto" onClick={() => setSimula(false)}>{t.sim.parar}</button>
            </div>
            <p className="ayuda">{t.sim.nota}</p>
          </div>)}
      </section>

      <div className="cuerpo">
        <div className="col-mapa"><Suspense fallback={<div className="mapa" />}><Mapa r={r} puntos={ev.puntos} km={km} marcha={marcha} /></Suspense></div>
        <div className="col-listas">
          <section>
            <div className="titular"><h2>{t.evento.puntos}</h2><button className="b" onClick={() => setPunto('nuevo')}>{t.evento.anadir}</button></div>
            <button className="b sec busca" onClick={() => setLug(true)}>{t.lugares.boton}</button>
            {ev.puntos.length === 0 && <p>{t.evento.sinPuntos}</p>}
            <ol className={conVel ? 'ruta con-vel' : 'ruta'}>
              <li><span className="r-km">0</span><span className="r-ico ext" /><span className="r-txt"><b>{t.evento.salidaPunto}</b></span>{conVel && <><span className="r-vel" /><span className="r-lle"><b>0:00</b></span></>}<span className="r-hora">{hecho ? <><b>{h(hecho.x.salio)}</b><small>{t.fue.previsto(ev.salida)}</small></> : <b>{ev.salida}</b>}</span></li>
              {ev.puntos.map((p) => { const m = margen(p); return (
                <li key={p.id}><button onClick={() => setPunto(p)} onMouseEnter={() => setKm(p.km)} onFocus={() => setKm(p.km)}>
                  <span className="r-km">{km1(p.km)}</span><span className="r-ico"><IconoTipo tipo={p.tipo} /></span>
                  <span className="r-txt"><b>{p.nombre}</b><small>{[p.tipo === 'corte' || p.tipo === 'otro' ? '' : `${t.punto.tipos[p.tipo]}${p.sitio ? ` ${t.lugares.en(p.sitio, p.aKm)}` : ''}`, p.corte && t.evento.corteA(p.corte)].filter(Boolean).join('. ')}</small>{difer(p.id)}{m !== null && !real(p.id) && <small className={m < 0 ? 'tarde' : m < 900 ? 'justo' : 'bien'}>{m < 0 ? t.evento.tarde(duracion(-m)) : t.evento.antes(duracion(m))}</small>}</span>
                  {conVel && <><span className="r-vel">{media(p.id, p.km)}</span><span className="r-lle">{tardo(p.id, p.km)}</span></>}<span className="r-hora">{fila(p.id) ?? paso(p.km)}</span></button></li>); })}
              <li><span className="r-km">{km1(r.distanciaKm)}</span><span className="r-ico ext" /><span className="r-txt"><b>{t.evento.metaPunto}</b>{difer(META)}</span>{conVel && <><span className="r-vel">{media(META, r.distanciaKm)}</span><span className="r-lle">{tardo(META, r.distanciaKm)}</span></>}<span className="r-hora">{fila(META) ?? paso(r.distanciaKm)}</span></li>
            </ol>
            <p className="ayuda">{conVel && <><span className="solo-pc">{t.evento.notaVel} </span><span className="solo-mv">{t.evento.notaVelM} </span></>}{hecho ? t.fue.notaPuntos[cuentaDesde(ev)] : directo.length ? t.fue.notaDirecto : tiempo ? `${t.evento.notaPaso} ${t.evento.notaDesde[cuentaDesde(ev)]}` : t.evento.sinPaso}</p>
          </section>
          {r.ele.length > 0 && <section>
            <h2>{t.evento.listaPuertos}</h2>
            {puertos.length === 0 ? <p>{t.evento.sinPuertos}</p> : <><ul className="puertos">{puertos.map((p) => { const q = hecho?.x.puertos.find((z) => z.puerto.iniKm === p.iniKm); return (
              <li key={p.iniKm}><button onClick={() => { setKm(p.finKm); document.querySelector('.banda')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }}>
                <span className="cat">{p.categoria ?? '–'}<span className="oculto">{p.categoria ? t.evento.categoria(p.categoria) : t.evento.sinCategoria}</span></span>
                <span className="r-txt"><b>{t.evento.tramo(km1(p.iniKm), km1(p.finKm))}</b><small>{t.evento.detalle(km1(p.longitudKm), pct(p.pendienteMedia), pct(p.pendienteMax))}</small>{q && <small>{[!Number.isNaN(q.w) && `${ent(q.w)} W`, !Number.isNaN(q.fc) && `${ent(q.fc)} lpm`, t.analisis.vam(ent(q.vam))].filter(Boolean).join(', ')}</small>}{q?.previsto && <small className={Math.abs(q.seg - q.previsto) < 15 ? '' : q.seg > q.previsto ? 'justo' : 'bien'}>{Math.abs(q.seg - q.previsto) < 15 ? t.fue.puertoJusto : t.fue.puerto(duracionHabla(q.seg - q.previsto), q.seg > q.previsto)}</small>}</span>
                <span className="r-hora">{q ? <><b>{crono(q.seg)}</b>{q.previsto && <small>{t.fue.previsto(crono(q.previsto))}</small>}</> : <b>{ent(p.desnivel)} m</b>}</span></button></li>); })}</ul><p className="ayuda">{t.evento.notaPuertos}</p></>}
          </section>}
          <section className="mas">
            {!import.meta.env.VITE_DEMO && <button className="b sec" onClick={exportar}>{COMPARTE ? t.evento.enviarGarmin : t.evento.exportar}</button>}{COMPARTE && !import.meta.env.VITE_DEMO && <p className="ayuda garmin-c">{t.evento.enviarGarminComo}</p>}<Link className="b sec" to="editar">{t.comun.editar}</Link><button className="b sec" onClick={duplicar}>{t.comun.duplicar}</button><button className="b texto peligro" onClick={() => setBorrar(true)}>{t.comun.borrar}</button>
          </section>
        </div>
      </div>
      {lug && <Lugares r={r} puntos={ev.puntos} onCorrige={(puntos) => guardar({ ...ev, puntos })} onCerrar={() => setLug(false)} onAnadir={(l) => { setLug(false); ponPuntos([...ev.puntos, ...l]); }} />}
      {punto && <FormPunto punto={punto === 'nuevo' ? null : punto} kmInicial={km} maxKm={r.distanciaKm} onCerrar={() => setPunto(null)} onQuitar={(x) => ponPuntos(ev.puntos.filter((p) => p.id !== x))} onGuardar={(p) => ponPuntos([...ev.puntos.filter((x) => x.id !== p.id), p])} />}
      {borrar && <Dialogo titulo={t.evento.confirmarBorrar(ev.nombre)} onCerrar={() => setBorrar(false)}><p>{t.evento.confirmarBorrarTexto}</p><div className="acciones"><button className="b sec" onClick={() => setBorrar(false)}>{t.comun.cancelar}</button><button className="b rojo" onClick={async () => { await borrarEvento(ev.id); ir('/eventos', { replace: true }); }}>{t.comun.borrar}</button></div></Dialogo>}
    </main>
  );
}
