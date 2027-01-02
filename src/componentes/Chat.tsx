import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Posicion } from '@tudons/core';
import { t } from '../i18n/es';
import { borrarMensaje, denunciar, escribir, oirPendientes, pendientes, textoError, type Mensaje, type Pendiente, type TipoMensaje, type Yo } from '../lib/directo';
import { ofende } from '../lib/filtro';
import { horaZona } from '../lib/formato';
import type { Nube } from '../lib/nube';
import { Dialogo } from './Dialogo';
const T = t.chat;
interface Props { n: Nube; id: string; uid: string; yo: Yo; dueno: string; zona: string; abierto: boolean; enMarcha: boolean; pos: Posicion | null }
export function Chat({ n, id, uid, yo, dueno, zona, abierto, enMarcha, pos }: Props) {
  const [ms, setMs] = useState<Record<string, Mensaje>>({}), [pend, setPend] = useState<Pendiente[]>(pendientes()), [txt, setTxt] = useState(''), [e, setE] = useState(''), [op, setOp] = useState<string | null>(null), [ocultos, setOcultos] = useState<Record<string, true>>({}), [ayuda, setAyuda] = useState(false), [aviso, setAviso] = useState(''), caja = useRef<HTMLUListElement>(null), soy = uid === dueno;
  useEffect(() => n.oir<Record<string, Mensaje>>(`chat/${id}`, (v) => setMs(v ?? {}), () => {}, 200), [n, id]);
  useEffect(() => n.oir<Record<string, true>>(`bloqueados/${uid}`, (v) => setOcultos(v ?? {}), () => {}), [n, uid]);
  useEffect(() => oirPendientes(() => setPend(pendientes())), []);
  // Firebase enseña lo escrito antes de que llegue al servidor: mientras siga en la lista de pendientes, no se da por enviado.
  const faltan = pend.filter((p) => p.ev === id), espera = new Set(faltan.map((p) => p.id)), hayOcultos = Object.values(ms).some((m) => ocultos[m.uid]);
  const lista = [...Object.entries(ms).filter(([k, m]) => !ocultos[m.uid] && !espera.has(k)).map(([k, m]) => ({ k, m, pend: false })), ...faltan.map((p) => ({ k: p.id, m: { ...p, env: 0 } as Mensaje, pend: true }))].sort((a, b) => (a.pend !== b.pend ? (a.pend ? 1 : -1) : a.m.env - b.m.env || (a.k < b.k ? -1 : 1)));
  const cuantos = lista.length; useEffect(() => { const c = caja.current; if (c) c.scrollTop = c.scrollHeight; }, [cuantos]);
  const manda = (x: string, tipo: TipoMensaje = 'texto', donde?: { lat: number; lon: number }) => { setE(''); escribir(n, id, uid, yo, x, tipo, donde).catch((y) => setE(textoError(y))); };
  const enviar = (x: FormEvent) => { x.preventDefault(); if (!txt.trim()) return; if (ofende(txt)) return setE(T.ofende); manda(txt); setTxt(''); };
  const o = op ? ms[op] : null, hace = async (f: () => Promise<unknown>, dice = '') => { setOp(null); try { await f(); setAviso(dice); } catch (y) { setE(textoError(y)); } };
  return <section><h2>{T.titulo}</h2>
    {lista.length === 0 && <p>{T.vacio}</p>}
    <ul ref={caja} className="chat" role="log" aria-label={T.titulo}>{lista.map(({ k, m, pend }) => <li key={k} className={`${m.tipo}${m.uid === uid ? " mio" : ""}`}>
      {m.tipo === 'auto' ? <span>{horaZona(m.t, zona)}. {m.texto}</span> : <>
        <span className="quien"><b>{m.uid === uid ? T.tu : m.nombre}</b>{m.uid === dueno && m.uid !== uid ? ` (${T.ciclista})` : ''} {pend ? T.pendiente : m.env - m.t > 120_000 ? `${horaZona(m.env, zona)}, ${T.escrito(horaZona(m.t, zona))}` : horaZona(m.env, zona)}</span><p>{m.texto}</p>
        {m.tipo === 'ayuda' && (m.lat !== undefined ? <a href={`https://www.google.com/maps/search/?api=1&query=${m.lat},${m.lon}`} target="_blank" rel="noopener">{T.donde}</a> : <span>{T.sinPos}</span>)}
        {!pend && <button className="mas-op" onClick={() => setOp(k)} aria-label={T.opciones(m.uid === uid ? T.tu : m.nombre)}>•••</button>}</>}</li>)}</ul>
    {hayOcultos && <button className="b texto" onClick={() => hace(() => n.poner({ [`bloqueados/${uid}`]: null }))}>{T.mostrar}</button>}
    {e && <p className="error" role="alert">{e}</p>}<p role="status" className="ayuda">{aviso}</p>
    {!abierto ? <p className="ayuda">{T.cerrado}</p> : <>
      {soy && <div className="rapidas">{T.rapidos.map((x) => <button key={x} className="b sec" onClick={() => manda(x, 'rapido')}>{x}</button>)}<button className="b rojo" onClick={() => setAyuda(true)}>{T.ayuda}</button></div>}
      {soy && enMarcha ? <p className="ayuda">{T.enMarcha}</p> : <form className="escribir" onSubmit={enviar}><label><span className="oculto">{T.escribe}</span><input value={txt} maxLength={500} onChange={(x) => setTxt(x.target.value)} enterKeyHint="send" /></label><button className="b">{T.enviar}</button></form>}</>}
    {o && <Dialogo titulo={o.uid === uid ? T.tu : o.nombre} onCerrar={() => setOp(null)}><p>{o.texto}</p><div className="acciones izq">{(o.uid === uid || soy) && <button className="b rojo" onClick={() => hace(() => borrarMensaje(n, id, op!))}>{T.borrar}</button>}{o.uid !== uid && <><button className="b sec" onClick={() => hace(() => denunciar(n, id, op!, o, uid), T.denunciado)}>{T.denunciar}</button><button className="b sec" onClick={() => hace(() => n.poner({ [`bloqueados/${uid}/${o.uid}`]: true }))}>{T.ocultar(o.nombre)}</button></>}<button className="b texto" onClick={() => setOp(null)}>{t.comun.cerrar}</button></div></Dialogo>}
    {ayuda && <Dialogo titulo={T.ayudaT} onCerrar={() => setAyuda(false)}><p>{T.ayudaTxt}</p><div className="acciones izq"><a className="b rojo" href="tel:112">{T.llamar}</a><button className="b" onClick={() => { setAyuda(false); manda(pos ? `${T.ayuda}. ${horaZona(pos.t, zona)}, km ${pos.km.toFixed(1).replace('.', ',')}` : T.ayuda, 'ayuda', pos ?? undefined); }}>{T.avisar}</button><button className="b texto" onClick={() => setAyuda(false)}>{t.comun.cancelar}</button></div></Dialogo>}
  </section>;
}
