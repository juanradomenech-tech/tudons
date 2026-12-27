import { useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { borrarCuenta, textoError } from '../lib/directo';
import { useSesion } from '../lib/sesion';
import { Dialogo } from './Dialogo';
const T = t.nube;
export function Cuenta() {
  const { n, uid, yo } = useSesion(), [abre, setAbre] = useState(false), [e, setE] = useState('');
  return <section className="cuenta"><h2>{T.cuenta}</h2>{n && uid ? <><p>{yo ? T.soy(yo.nombre) : ''}</p><div className="acciones izq"><button className="b sec" onClick={() => n.salir()}>{T.salir}</button><button className="b texto peligro" onClick={() => setAbre(true)}>{T.borrarCuenta}</button></div></> : <><p>{T.motivo.cuenta}</p><div><Link className="b sec" to="/entrar">{T.entrar}</Link></div></>}<Link to="/legal">{t.legal.titulo}</Link>
    {abre && <Dialogo titulo={T.borrarTitulo} onCerrar={() => setAbre(false)}><p>{T.borrarTexto}</p>{e && <p className="error" role="alert">{e}</p>}<div className="acciones"><button className="b sec" onClick={() => setAbre(false)}>{t.comun.cancelar}</button><button className="b rojo" onClick={async () => { try { await borrarCuenta(n!, uid!); setAbre(false); } catch (y) { setE(textoError(y)); } }}>{t.comun.borrar}</button></div></Dialogo>}</section>;
}
