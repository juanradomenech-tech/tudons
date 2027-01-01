import { useState } from 'react';
import { t } from '../i18n/es';
import { HAY_AVISO, ponAviso, useAviso } from '../lib/avisoNoche';
const T = t.avisoNoche, LAS21 = 21 * 60, tx = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const useCambia = () => { const [mal, setMal] = useState(false); return { mal, cambia: (m: number | null) => ponAviso(m).then((ok) => setMal(!ok), () => setMal(true)) }; };
/** En Perfil: sí o no, y a qué hora. */
export function AvisoNoche() {
  const x = useAviso(), { mal, cambia } = useCambia(); if (!HAY_AVISO) return null; const si = typeof x === 'number';
  return <section className="cuenta aspecto"><h2>{T.ajuste}</h2><div className="elige" role="group" aria-label={T.ajuste}><button type="button" aria-pressed={si} onClick={() => cambia(si ? x : LAS21)}>{T.si}</button><button type="button" aria-pressed={!si} onClick={() => cambia(null)}>{T.no}</button></div>
    {si && <label className="campo">{T.hora}<input type="time" min="20:00" max="23:45" value={tx(x)} onChange={(e) => { const [h, m] = e.target.value.split(':').map(Number); if (h >= 20) cambia(h * 60 + m); }} /></label>}{mal && <p className="error" role="alert">{T.sinPermiso}</p>}<p className="ayuda">{T.ayuda}</p></section>;
}
/** Debajo del primer resumen: se ofrece una vez. */
export function OfreceAviso() {
  const x = useAviso(), [hecho, setHecho] = useState(false), { mal, cambia } = useCambia(); if (!HAY_AVISO) return null; if (hecho && typeof x === 'number') return <p className="pre-g" role="status"><span>{T.puesto(tx(x))}</span></p>; if (x !== undefined) return null;
  return <><div className="pre-m"><button type="button" className="b" onClick={() => { setHecho(true); cambia(LAS21); }}>{T.ofrece}</button><button type="button" className="b sec" onClick={() => cambia(null)}>{T.noGracias}</button></div>{mal && <p className="error" role="alert">{T.sinPermiso}</p>}</>;
}
