import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { useState } from 'react';
import { textoError } from '../lib/directo';
import { HAY_NUBE } from '../lib/nube';
import { useSesion } from '../lib/sesion';
const T = t.nube;
/** Invita a registrarse o a guardar los datos en la cuenta. Si ya está hecho, no aparece. */
export function Guardado() {
  const { cargando, falla, n, uid, yo } = useSesion(), [e, setE] = useState('');
  if (!HAY_NUBE || cargando || falla || !n || yo?.datos) return null;
  return <section className="guardado"><div><h2>{uid ? T.guardarT : T.registroT}</h2><p>{uid ? T.guardarTxt : T.registroTxt}</p>{e && <p className="error" role="alert">{e}</p>}</div>
    {uid && yo ? <button className="b" onClick={async () => { try { await n.poner({ [`usuarios/${uid}/datos`]: n.AHORA }); } catch (x) { setE(textoError(x)); } }}>{T.guardarB}</button> : <Link className="b" to="/entrar">{T.registroB}</Link>}</section>;
}
