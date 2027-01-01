import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import type { EstadoGarmin } from '../lib/garmin';
import { HAY_SALUD, useNoches } from '../lib/salud';
import { useSesion } from '../lib/sesion';
import { useWhoop } from '../lib/whoop';
import { Dialogo } from './Dialogo';
const T = t.bienvenida, DIAS = 14 * 864e5;
/** undefined mientras no se sabe; null si esta cuenta no lo tiene. */
export function useGarmin() {
  const { n, uid } = useSesion(), [e, setE] = useState<EstadoGarmin | null | undefined>();
  useEffect(() => { setE(undefined); if (n && uid) return n.oir<EstadoGarmin>(`garmin/${uid}/estado`, setE, () => setE(null)); }, [n, uid]); return e;
}
const clave = (uid: string) => `tudons-bienvenida-${uid}`, vista = (uid: string) => { try { return !!localStorage.getItem(clave(uid)); } catch { return true; } };
/**
 * A quien se acaba de registrar, lo primero: conectar sus aparatos. Sale en la portada hasta que conecte uno o la cierre, y solo las dos primeras semanas.
 * Lo que se sabe de cuándo se registró es la fecha en que aceptó las condiciones. El cierre se recuerda en cada aparato.
 */
export function Bienvenida() {
  const { uid, yo } = useSesion(), w = useWhoop(), g = useGarmin(), s = useNoches(), [cerrada, setCerrada] = useState(false);
  if (!uid || !yo || cerrada || w === undefined || g === undefined || w?.estado || g || s.si || Date.now() - yo.condiciones > DIAS || vista(uid)) return null;
  const cierra = () => { try { localStorage.setItem(clave(uid), '1'); } catch { /* sin espacio */ } setCerrada(true); };
  return <Dialogo titulo={T.titulo} onCerrar={cierra}><p>{T.intro(yo.nombre)}</p>
    <ul className="bv">{(['whoop', 'apple', 'archivos', 'strava'] as const).map((k) => <li key={k}><Link to={`/conectores?ver=${k}`}><b>{T.op[k][0]}</b><span>{T.op[k][1]}{k === 'apple' && !HAY_SALUD && ` ${T.enApp}`}</span><i aria-hidden="true">›</i></Link></li>)}</ul>
    <p className="ayuda">{T.sensores}</p><div className="acciones"><button type="button" className="b sec" onClick={cierra}>{T.luego}</button></div></Dialogo>;
}
