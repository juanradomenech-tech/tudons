import { useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { diaLocal, hoyIso } from '../lib/formato';
import { guardarNota, type Nota as TipoNota, type Salida } from '../lib/salidas';
import type { Cargas } from './Forma';
const T = t.nota, UNO = Array.from({ length: 10 }, (_, i) => i + 1), P = ['mal', 'normal', 'bien'] as const;
/** Cuánto ha costado y cómo iban las piernas. Dos toques: se guarda solo. */
function Botones({ s, alPoner }: { s: Salida; alPoner?: (n: TipoNota) => void }) {
  const [n, setN] = useState<TipoNota>(s.nota ?? {}), [mal, setMal] = useState(false), pon = async (x: TipoNota) => { const antes = n, v = { ...n, ...x }; setN(v); setMal(false); try { await guardarNota(s.id, v); alPoner?.(v); } catch { setN(antes); setMal(true); } };
  return <div className="nota-b"><fieldset><legend>{T.costo}</legend><div className="nota-n">{UNO.map((e) => <button type="button" key={e} aria-pressed={n.e === e} onClick={() => pon({ e })}>{e}</button>)}</div><p className="ayuda">{n.e ? T.esc[n.e - 1] : T.escala}</p></fieldset>
    <fieldset><legend>{T.piernas}</legend><div className="elige">{P.map((p) => <button type="button" key={p} aria-pressed={n.p === p} onClick={() => pon({ p })}>{T.p[p]}</button>)}</div></fieldset>{mal && <p className="error" role="alert">{t.form.e.guardar}</p>}</div>;
}
export const NotaSalida = ({ s }: { s: Salida }) => <section className="nota banda"><h2>{T.titulo}</h2><Botones key={s.id} s={s} /></section>;
/** En la portada, solo mientras falta la nota de la última salida (hoy o ayer). */
export function NotaPendiente({ c: { ss, cargar } }: { c: Cargas }) {
  const [hecha, setHecha] = useState<string | null>(null), s = ss?.length ? ss.reduce((a, b) => (b.inicio > a.inicio ? b : a)) : null;
  if (!s || s.ejemplo || Date.now() / 1000 - s.inicio > 36 * 3600 || (hecha !== s.id && s.nota?.e && s.nota.p)) return null; const hoy = diaLocal(s.inicio) === hoyIso();
  if (hecha === s.id) return <p className="nota-ok" role="status">{T.gracias}</p>;
  return <section className="bloque nota"><h2>{hoy ? T.pregunta : T.preguntaAyer}</h2><p className="ayuda"><Link to={`/salida/${s.id}`}>{s.nombre}</Link>. {T.para}</p><Botones key={s.id} s={s} alPoner={(n) => { if (n.e && n.p) { setHecha(s.id); cargar(); } }} /></section>;
}
