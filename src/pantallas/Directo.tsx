import { ES_APP } from '../lib/nativo';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { estadoVisto, preverPaso, type Posicion, type PuntoRecorrido } from '@tudons/core';
import { t } from '../i18n/es';
import { AvisosRuta } from '../componentes/AvisosRuta';
import { crono, duracion, ent, fechaLarga, horaZona, km1 } from '../lib/formato';
import { guardarEvento, leerEvento, leerEventos } from '../lib/eventos';
import { sincronizar } from '../lib/cuenta';
import { abrir, borrarDirecto, dejar, enlace, publicar, quitar, renovarEnlace, textoError, unirse, type EventoNube, type EventoVivo, type Miembro, type Yo } from '../lib/directo';
import type { Nube } from '../lib/nube';
import { useEmision } from '../lib/useEmision';
import { difCorta, textoPaso } from '../lib/pasos';
import { Chat } from '../componentes/Chat';
import { Dato } from '../componentes/Dato';
import { Dialogo } from '../componentes/Dialogo';
import { Invitar } from '../componentes/Invitar';
import { IconoTipo } from '../componentes/Iconos';
import { Perfil } from '../componentes/Perfil';
import { Puerta } from '../componentes/Puerta';
import { ConPlan } from '../componentes/Suscripcion';
const Mapa = lazy(() => import('../componentes/Mapa')), T = t.directo;

const Aviso = ({ x }: { x: string }) => <main className="hoja estrecha"><p role="status">{x}</p><p className="acciones izq"><Link className="b sec" to="/eventos">{t.comun.volver}</Link></p></main>;
/** Hace algo una sola vez y lleva al directo. */
function Paso({ hacer }: { hacer: () => Promise<string> }) {
  const ir = useNavigate(), [e, setE] = useState(''), hecho = useRef(false);
  useEffect(() => { if (hecho.current) return; hecho.current = true; hacer().then((id) => ir(`/directo/${id}`, { replace: true }), (x) => setE(x?.message === 'no' ? t.evento.noExiste : x?.codigo === 'permiso' ? T.enlaceMal : textoError(x))); }, []);
  return <Aviso x={e || T.preparando} />;
}
export function Publicar() {
  const { id } = useParams();
  return <Puerta motivo="compartir">{(n, uid, yo) => <ConPlan que="compartir"><Paso hacer={async () => { const e = await leerEvento(id!); if (!e) throw new Error('no'); const nube = await publicar(n, e, uid, yo); await guardarEvento({ ...e, nube }); return nube; }} /></ConPlan>}</Puerta>;
}
export function Seguir() {
  const { id, codigo } = useParams();
  return <Puerta motivo="seguir">{(n, uid, yo) => <Paso hacer={async () => { await unirse(n, id!, codigo!, uid, yo); return id!; }} />}</Puerta>;
}
export function Entrar() { const ir = useNavigate(); return <Puerta motivo="cuenta">{(_n, _uid, yo) => <Volver ir={() => ir(Date.now() - yo.condiciones < 12e4 ? '/' : '/perfil', { replace: true })} />}</Puerta>; }
function Volver({ ir }: { ir: () => void }) { useEffect(ir, []); return null; }
export function Directo() { const { id } = useParams(); return <Puerta motivo="seguir">{(n, uid, yo) => <Carga key={id} n={n} uid={uid} yo={yo} id={id!} />}</Puerta>; }

interface Base { n: Nube; uid: string; yo: Yo; id: string }
function Carga({ n, uid, yo, id }: Base) {
  const [ev, setEv] = useState<EventoVivo | null | undefined>();
  useEffect(() => n.oir<EventoNube>(`eventos/${id}`, (v) => { setEv(v ? abrir(v) : null); if (v) document.title = `${v.nombre} · ${t.app}`; }, () => setEv(null)), [n, id]);
  // Si el ciclista cambió el evento en su dispositivo, se actualiza al abrir el directo.
  const mio = ev?.dueno === uid; useEffect(() => { if (mio) (yo.datos ? sincronizar(n, uid).catch(() => {}) : Promise.resolve()).then(leerEventos).then((l) => { const e = l.find((x) => x.nube === id); if (e) publicar(n, e, uid, yo).catch(() => {}); }, () => {}); }, [mio]);
  if (ev === undefined) return <Aviso x={t.nube.conectando} />;
  return ev ? <Vista {...{ n, uid, yo, id, ev }} /> : <Aviso x={T.noExiste} />;
}

function Vista({ n, uid, yo, id, ev }: Base & { ev: EventoVivo }) {
  const ir = useNavigate(), r = ev.recorrido, soy = ev.dueno === uid, [pos, setPos] = useState<Posicion | null>(null), [ahora, setAhora] = useState(Date.now() + n.desfase()), [km, setKm] = useState<number | null>(null), [sale, setSale] = useState(false), [e, setE] = useState('');
  useEffect(() => n.oir<Posicion>(`directo/${id}`, (p) => { setPos(p); setAhora(Date.now() + n.desfase()); }, () => {}), [n, id]);
  useEffect(() => { const h = setInterval(() => setAhora(Date.now() + n.desfase()), 5000); return () => clearInterval(h); }, [n]);
  const em = useEmision(n, id, ev, uid, yo, pos), est = estadoVisto(pos, ahora), obj = ev.objetivoMin ? ev.objetivoMin * 60 : null, viva = est === 'marcha' || est === 'parado' || est === 'sinSenal', h = (ms: number) => horaZona(ms, ev.zona);
  const meta = pos && viva ? preverPaso(r, obj, pos, r.distanciaKm) : null;
  const sube = useMemo(() => { if (!pos || !r.ele.length) return null; let s = 0; const m = r.km.length; for (let i = Math.max(1, Math.ceil((pos.km / r.distanciaKm) * (m - 1))); i < m; i++) s += Math.max(0, r.ele[i] - r.ele[i - 1]); return s; }, [pos?.km, r]);
  const marcha = useMemo(() => (pos ? { km: pos.km, viejo: est === 'sinSenal' || est === 'fin', lat: pos.lat, lon: pos.lon } : null), [pos, est]);
  const cierra = async (f: () => Promise<unknown>) => { try { await f(); ir('/eventos', { replace: true }); } catch (x) { setE(textoError(x)); setSale(false); } };
  const ultimo = soy && em.modo ? em.pasos[em.pasos.length - 1] : undefined, pasoDe = (k: string) => (soy ? em.pasos.find((x) => x.ids.includes(k)) : undefined);
  const fila = (p: PuntoRecorrido) => { const real = pasoDe(p.id); const x = pos && viva ? preverPaso(r, obj, pos, p.km) : null, ya = pos && pos.km >= p.km; return <li key={p.id}><button onClick={() => setKm(p.km)}><span className="r-km">{km1(p.km)}</span><span className="r-ico"><IconoTipo tipo={p.tipo} /></span><span className="r-txt"><b>{p.nombre}</b><small>{[p.tipo === 'corte' || p.tipo === 'otro' ? '' : t.punto.tipos[p.tipo], p.corte && t.evento.corteA(p.corte)].filter(Boolean).join('. ')}</small>{real ? <small className={(real.dif ?? 0) > 60 ? 'justo' : 'bien'}>{textoPaso(real, ev.zona).fila}</small> : ya ? <small className="bien">{T.yaPaso}</small> : x && <small>{T.paso(h(x.min), h(x.max))}</small>}</span></button></li>; };

  return <main className="evento">
    <header className="cab"><Link to="/" className="atras">{t.comun.volver}</Link><p className="etiqueta">{T.titulo}</p><h1>{ev.nombre}</h1><p className="entradilla">{soy ? T.eresTu : T.sigues(ev.ciclista)}. {T.saldra(fechaLarga(ev.fecha).toLowerCase(), ev.salida)}</p></header>
    <section className="banda" aria-label={T.titulo}>
      <div className="vivo" data-estado={est}>
        <div className="sim-cab"><p className="estado" role="status"><i />{est === 'espera' && soy ? T.esperaTu : T[est]}</p>{pos && viva && <p className="edad">{ahora - pos.t > 45_000 ? T.hace(duracion(Math.max(60_000, ahora - pos.t) / 1000)) : T.ahora}</p>}</div>
        {pos && <dl className="datos">{soy && em.modo && em.reloj && <Dato ancho n={em.reloj.pausa ? t.pasos.enPausa : t.pasos.enMarcha} v={crono(em.reloj.marcha)} />}{soy && em.modo && em.dif !== null && <Dato ancho n={Math.abs(em.dif) < 15 ? t.pasos.clavado : em.dif > 0 ? t.pasos.detras : t.pasos.delante} v={difCorta(em.dif)} />}{meta && <Dato ancho n={T.llega} v={T.entre(h(meta.min), h(meta.max))} />}<Dato n={t.sim.recorrido} v={km1(pos.km)} u="km" /><Dato n={t.sim.faltan} v={km1(r.distanciaKm - pos.km)} u="km" />{sube !== null && <Dato n={t.sim.sube} v={ent(sube)} u="m" />}</dl>}
        {ultimo && <div className={`paso-av${(ultimo.dif ?? 0) >= 15 ? ' tarde' : ''}`} role="status">{ultimo.dif !== null && Math.abs(ultimo.dif) >= 15 && <strong aria-hidden="true">{difCorta(ultimo.dif)}</strong>}<b>{textoPaso(ultimo, ev.zona).titulo}</b><span>{textoPaso(ultimo, ev.zona).texto}</span></div>}
        {pos?.fuera && viva && <p>{T.fuera}</p>}
        {soy && <div className="mando">{em.modo ? <><button className="b" onClick={em.terminar}>{T.terminar}</button><p>{em.modo === 'sim' ? T.simulando : `${T.compartiendo} ${(ES_APP ? T.pantallaApp : T.pantalla)}`}</p></> : <><button className="b" onClick={() => em.empezar('gps')}>{T.empezar}</button><p>{T.consentimiento} {(ES_APP ? T.pantallaApp : T.pantalla)}{ev.puntos.length > 0 && ` ${t.pasos.explica}`}</p><button className="b sec" onClick={() => em.empezar('sim')}>{T.probar}</button></>}{em.aviso && <p className="error" role="alert">{T.gps[em.aviso]}</p>}</div>}
        {soy && <AvisosRuta />}
        {soy && <Gente {...{ n, id, uid }} nombre={ev.nombre} arriba />}
      </div>
      <Perfil r={r} puntos={ev.puntos} km={km} onKm={setKm} marcha={marcha} onPunto={(p) => setKm(p.km)} />
    </section>
    {e && <p className="error hueco" role="alert">{e}</p>}
    <div className="cuerpo">
      <div className="col-mapa"><Suspense fallback={<div className="mapa" />}><Mapa r={r} puntos={ev.puntos} km={km} marcha={marcha} /></Suspense></div>
      <div className="col-listas">
        <Chat {...{ n, id, uid, yo }} dueno={ev.dueno} zona={ev.zona} abierto={ahora < ev.chatHasta} enMarcha={soy && !!em.modo && est === 'marcha'} pos={pos} />
        {soy && <Gente {...{ n, id, uid }} nombre={ev.nombre} />}
        {ev.puntos.length > 0 && <section><h2>{t.evento.puntos}</h2><ol className="ruta">{ev.puntos.map(fila)}</ol>{viva && <p className="ayuda">{T.estimada}</p>}</section>}
        <section className="mas"><button className="b texto peligro" onClick={() => setSale(true)}>{soy ? T.borrar : T.dejar}</button></section>
      </div>
    </div>
    {sale && <Dialogo titulo={soy ? T.borrarT : `${T.dejar}: ${ev.ciclista}`} onCerrar={() => setSale(false)}>{soy && <p>{T.borrarTxt}</p>}<div className="acciones"><button className="b sec" onClick={() => setSale(false)}>{t.comun.cancelar}</button><button className="b rojo" onClick={() => cierra(async () => { if (soy) { await borrarDirecto(n, id, uid); for (const x of await leerEventos()) if (x.nube === id) await guardarEvento({ ...x, nube: undefined }); } else await dejar(n, id, uid); })}>{soy ? t.comun.borrar : T.dejar}</button></div></Dialogo>}
  </main>;
}

function Gente({ n, id, uid, nombre, arriba }: { n: Nube; id: string; uid: string; nombre: string; arriba?: boolean }) {
  const [ms, setMs] = useState<Record<string, Miembro>>({}), [cod, setCod] = useState<string | null>(null), [q, setQ] = useState<string | null>(null), [dice, setDice] = useState(''), [inv, setInv] = useState(false);
  useEffect(() => n.oir<Record<string, Miembro>>(`miembros/${id}`, (v) => setMs(v ?? {}), () => {}), [n, id]);
  useEffect(() => n.oir<string>(`invitaciones/${id}`, setCod, () => {}), [n, id]);
  const l = Object.entries(ms).filter(([k]) => k !== uid).sort((a, b) => a[1].alta - b[1].alta), url = cod ? enlace(id, cod) : '', haz = async (f: () => Promise<unknown>, ok = '') => { try { await f(); setDice(ok); } catch (x) { setDice(textoError(x)); } };
  const dlg = inv && cod && <Invitar texto={T.invitarTxt(nombre)} url={url} onCerrar={() => setInv(false)} />;
  if (arriba) return <div className="invita"><button className="b sec" disabled={!cod} onClick={() => setInv(true)}>{t.invita.boton}</button><p>{t.invita.siguen(l.length)}</p>{dlg}</div>;
  return <section>{dlg}<div className="titular"><h2>{T.gente}</h2><button className="b" disabled={!cod} onClick={() => setInv(true)}>{T.invitar}</button></div>
    {l.length === 0 && <p>{T.nadie}</p>}<ul className="gente">{l.map(([k, m]) => <li key={k}><b>{m.nombre}</b><button className="b texto" onClick={() => setQ(k)}>{T.quitar}<span className="oculto"> {m.nombre}</span></button></li>)}</ul>
    <p role="status">{dice}</p><p className="ayuda">{T.nota}</p><button className="b texto" style={{ paddingInline: 0 }} onClick={() => haz(() => renovarEnlace(n, id), T.renovado)}>{T.renovar}</button>
    {q && ms[q] && <Dialogo titulo={T.quitarT(ms[q].nombre)} onCerrar={() => setQ(null)}><p>{T.quitarTxt}</p><div className="acciones"><button className="b sec" onClick={() => setQ(null)}>{t.comun.cancelar}</button><button className="b rojo" onClick={() => { const x = q; setQ(null); haz(() => quitar(n, id, x)); }}>{T.quitar}</button></div></Dialogo>}
  </section>;
}
