import { t } from '../i18n/es';
import { ponTema, TEMAS, useTema } from '../lib/tema';
const T = t.aspecto;
/** Día, noche o lo que tenga puesto el aparato. */
export function Aspecto() {
  const x = useTema();
  return <section className="cuenta aspecto"><h2>{T.titulo}</h2><div className="elige" role="group" aria-label={T.titulo}>{TEMAS.map((k) => <button type="button" key={k} aria-pressed={x === k} onClick={() => ponTema(k)}>{T[k]}</button>)}</div><p className="ayuda">{T.ayuda[x]}</p></section>;
}
