import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { t } from '../i18n/es';
import { retirarDatos, sincronizar, vaciarDispositivo } from '../lib/cuenta';
import { borrarCuenta, textoError } from '../lib/directo';
import { useEstadoCuenta } from '../lib/estadoCuenta';
import { horaLocal } from '../lib/formato';
import { ES_APP } from '../lib/nativo';
import { useSesion } from '../lib/sesion';
import { Dialogo } from './Dialogo';
import { PorCorreo, PorMovil } from './Puerta';
const T = t.nube;
type Abierto = null | 'borrar' | 'salir' | 'salirMal' | 'retirar' | 'correo' | 'movil';
export function Cuenta() {
  const { n, uid, yo } = useSesion(), est = useEstadoCuenta(), [abre, setAbre] = useState<Abierto>(null), [e, setE] = useState(''), [dice, setDice] = useState(''), [ocupa, setOcupa] = useState(false), ve = useNavigate();
  if (!n || !uid) return <section className="cuenta"><h2>{T.cuenta}</h2><p>{T.motivo.cuenta}</p><div><Link className="b" to="/entrar">{T.registroB}</Link></div><Link to="/legal">{t.legal.titulo}</Link></section>;
  const ac = n.accesos(), cierra = () => { setAbre(null); setE(''); }, haz = async (f: () => Promise<unknown>, ok = '') => { setOcupa(true); setE(''); try { await f(); cierra(); setDice(ok); } catch (x) { setE(textoError(x)); } setOcupa(false); };
  const salir = async (perder: boolean) => { if (yo?.datos) { if (!perder) { setOcupa(true); try { await sincronizar(n, uid); } catch { setOcupa(false); return setAbre('salirMal'); } } await vaciarDispositivo(); } setOcupa(false); cierra(); await n.salir(); ve('/entrar', { replace: true }); };
  const fila = (nombre: string, tiene: string | undefined, anade: ReactNode) => <li key={nombre}><span><b>{nombre}</b>{tiene && <small>{tiene}</small>}</span>{!tiene && anade}</li>;
  return <section className="cuenta"><h2>{T.cuenta}</h2><p>{yo ? T.soy(yo.nombre) : ''}</p>
    <p role="status">{!yo?.datos ? T.estado.no : est?.paso === 'guardando' ? T.estado.guardando : est?.paso === 'mal' ? T.estado.mal : est?.t ? T.estado.listo(horaLocal(est.t / 1000)) : ''}</p>
    {yo && !yo.datos && <><p>{T.guardarTxt}</p><div><button className="b" onClick={() => haz(() => n.poner({ [`usuarios/${uid}/datos`]: n.AHORA }))}>{T.guardarB}</button></div></>}
    <h3>{T.accesos}</h3><p>{T.accesosTxt}</p><ul className="accesos">
      {fila('Google', ac.google, <button className="b sec" disabled={ocupa} onClick={() => haz(() => n.unirGoogle())}>{T.anadir}<span className="oculto"> Google</span></button>)}
      {(ES_APP || ac.apple) && fila('Apple', ac.apple, <button className="b sec" disabled={ocupa} onClick={() => haz(() => n.unirApple())}>{T.anadir}<span className="oculto"> Apple</span></button>)}
      {fila(T.conCorreo, ac.correo, <button className="b sec" onClick={() => setAbre('correo')}>{T.anadir}<span className="oculto"> {T.conCorreo}</span></button>)}
      {fila(T.conMovil, ac.movil, <button className="b sec" onClick={() => setAbre('movil')}>{T.anadir}<span className="oculto"> {T.conMovil}</span></button>)}</ul>
    {e && !abre && <p className="error" role="alert">{e}</p>}<p role="status">{dice}</p>
    <div className="acciones izq"><button className="b sec" disabled={ocupa} onClick={() => (yo?.datos ? setAbre('salir') : salir(false))}>{T.salir}</button>{yo?.datos && <button className="b texto" onClick={() => setAbre('retirar')}>{T.retirar}</button>}<button className="b texto peligro" onClick={() => setAbre('borrar')}>{T.borrarCuenta}</button></div><Link to="/legal">{t.legal.titulo}</Link>
    {abre === 'correo' && <Dialogo titulo={T.conCorreo} onCerrar={cierra}><PorCorreo n={n} unir alTerminar={() => { cierra(); setDice(T.verificacion); }} /><button className="b texto" onClick={cierra}>{t.comun.cancelar}</button></Dialogo>}
    {abre === 'movil' && <Dialogo titulo={T.conMovil} onCerrar={cierra}><PorMovil pedirCodigo={(m, a) => n.unirMovil(m, a)} alTerminar={cierra} /><button className="b texto" onClick={cierra}>{t.comun.cancelar}</button></Dialogo>}
    {(abre === 'salir' || abre === 'salirMal') && <Dialogo titulo={T.salirT} onCerrar={cierra}><p>{abre === 'salir' ? T.salirTxt : T.salirMal}</p><div className="acciones"><button className="b sec" onClick={cierra}>{t.comun.cancelar}</button><button className={abre === 'salir' ? 'b' : 'b rojo'} disabled={ocupa} onClick={() => salir(abre === 'salirMal')}>{abre === 'salir' ? T.salir : T.salirIgual}</button></div></Dialogo>}
    {abre === 'retirar' && <Dialogo titulo={T.retirarT} onCerrar={cierra}><p>{T.retirarTxt}</p>{e && <p className="error" role="alert">{e}</p>}<div className="acciones"><button className="b sec" onClick={cierra}>{t.comun.cancelar}</button><button className="b rojo" disabled={ocupa} onClick={() => haz(() => retirarDatos(n, uid))}>{T.retirarB}</button></div></Dialogo>}
    {abre === 'borrar' && <Dialogo titulo={T.borrarTitulo} onCerrar={cierra}><p>{T.borrarTexto}</p>{e && <p className="error" role="alert">{e}</p>}<div className="acciones"><button className="b sec" onClick={cierra}>{t.comun.cancelar}</button><button className="b rojo" disabled={ocupa} onClick={() => haz(async () => { await borrarCuenta(n, uid); ve('/entrar', { replace: true }); })}>{t.comun.borrar}</button></div></Dialogo>}
  </section>;
}
