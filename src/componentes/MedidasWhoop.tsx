import { t } from '../i18n/es';
import { ent, km1 } from '../lib/formato';
import { useWhoop } from '../lib/whoop';
const T = t.cuerpo;
/** Peso, altura y pulso máximo que hay puestos en WHOOP. */
export function MedidasWhoop() {
  const w = useWhoop(), b = w?.cuerpo; if (!w?.dias || !Object.keys(w.dias).length) return null;
  return <section className="bloque"><h2>{T.medidas}</h2>{b ? <table className="tabla sueltos"><tbody>{([[T.peso, b.peso && `${km1(b.peso)} kg`], [T.alt, b.alt && `${ent(b.alt * 100)} cm`], [T.max, b.max && `${ent(b.max)} lpm`]] as [string, string | undefined][]).filter((x) => x[1]).map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table> : <p className="ayuda">{T.faltaMedidas}</p>}</section>;
}
