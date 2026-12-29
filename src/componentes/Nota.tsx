import { useState } from 'react';
import { t } from '../i18n/es';
import { guardarNota, type Nota as TipoNota, type Salida } from '../lib/salidas';
const T = t.nota, UNO = Array.from({ length: 10 }, (_, i) => i + 1), P = ['mal', 'normal', 'bien'] as const;
/** Cuánto ha costado y cómo iban las piernas. Dos toques: se guarda solo. */
function Botones({ s }: { s: Salida }) {
  const [n, setN] = useState<TipoNota>(s.nota ?? {}), [mal, setMal] = useState(false), pon = async (x: TipoNota) => { const antes = n, v = { ...n, ...x }; setN(v); setMal(false); try { await guardarNota(s.id, v); } catch { setN(antes); setMal(true); } };
  return <div className="nota-b"><fieldset><legend>{T.costo}</legend><div className="nota-n">{UNO.map((e) => <button type="button" key={e} aria-pressed={n.e === e} onClick={() => pon({ e })}>{e}</button>)}</div><p className="ayuda">{n.e ? T.esc[n.e - 1] : T.escala}</p></fieldset>
    <fieldset><legend>{T.piernas}</legend><div className="elige">{P.map((p) => <button type="button" key={p} aria-pressed={n.p === p} onClick={() => pon({ p })}>{T.p[p]}</button>)}</div></fieldset>{mal && <p className="error" role="alert">{t.form.e.guardar}</p>}</div>;
}
export const NotaSalida = ({ s }: { s: Salida }) => <section className="nota banda"><h2>{T.titulo}</h2><p className="ayuda">{T.para}</p><Botones key={s.id} s={s} /></section>;
