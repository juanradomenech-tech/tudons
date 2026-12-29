import { useState } from 'react';
import { t } from '../i18n/es';
import { ES_APP } from '../lib/nativo';
import { decir, leeAvisos, ponAvisos, type AvisosRuta as A } from '../lib/voz';
const T = t.voz;
/** Qué se avisa en ruta y si se dice en voz alta. Se puede cambiar también en marcha. */
export function AvisosRuta() {
  const [a, setA] = useState(leeAvisos), [no, setNo] = useState(false), pon = (x: Partial<A>) => { const y = { ...a, ...x }; setA(y); ponAvisos(y); };
  return <fieldset className="av-ruta"><legend>{T.titulo}</legend>
    <label className="casilla"><input type="checkbox" checked={a.voz} onChange={(e) => pon({ voz: e.target.checked })} /><span>{T.voz}</span></label>
    <label className="casilla"><input type="checkbox" checked={a.comer} onChange={(e) => pon({ comer: e.target.checked })} /><span>{T.comer}</span></label>
    <button type="button" className="b sec" onClick={async () => setNo(!(await decir(T.prueba, { golpes: 1, ya: true })))}>{T.probar}</button>
    {no && <p className="error" role="alert">{ES_APP ? T.viejo : T.no}</p>}<p className="ayuda">{ES_APP ? T.ayuda : T.ayudaWeb}</p></fieldset>;
}
