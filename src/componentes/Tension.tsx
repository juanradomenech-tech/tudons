import { useState, type FormEvent } from 'react';
import { t } from '../i18n/es';
import { ent, fechaCorta, hoyIso } from '../lib/formato';
import { Arcos } from './Arcos';
import { degradado, enEscala, tramo, guardarTension, leeTension, quitarTension, sueleTension } from '../lib/tension';
import { Dialogo } from './Dialogo';
import type { Cargas } from './Forma';
const T = t.tension, DE = ['whoop', 'brazo'] as const;
/** Se apunta a mano: WHOOP no la da a otras apps (comprobado el 29-12-2026). Se dice en qué tramo de la guía cae la lectura, sin diagnosticar, y no cuenta en el índice. */
export function Tension({ c: { yo, cargar } }: { c: Cargas }) {
  const l = [...(yo?.tension ?? [])].reverse(), u = l[0], s = u && sueleTension(l), [abre, setAbre] = useState(false), [f, setF] = useState({ s: '', d: '', de: u?.de ?? 'whoop' as (typeof DE)[number] }), [e, setE] = useState('');
  const enviar = async (x: FormEvent) => { x.preventDefault(); const a = leeTension(f.s), b = leeTension(f.d); if (!a || !b || a <= b) return setE(T.mal); try { await guardarTension({ dia: hoyIso(), s: a, d: b, de: f.de }); setAbre(false); setE(''); setF({ ...f, s: '', d: '' }); cargar(); } catch { setE(T.fallo); } };
  return <div className="itu-t"><div><span>{T.titulo}</span>{u ? <><b>{ent(u.s)}/{ent(u.d)}<small>mmHg</small></b><small>{T.linea(fechaCorta(u.dia), T.de[u.de], s ? `${ent(s.s)}/${ent(s.d)}` : '')}</small></> : <small>{T.nada}</small>}</div><button type="button" className="b sec" onClick={() => { setE(''); setAbre(true); }}>{T.apuntar}</button>
    {u && <Arcos l={(['s', 'd'] as const).map((k) => ({ k: `ten-${k}`, n: k === 's' ? T.cortaAlta : T.cortaBaja, v: ent(u[k]), u: 'mmHg', de: s ? T.sueles(ent(s[k])) : '', mas: [T.ref[k]], punto: enEscala(k, u[k]), tonos: degradado(k), raya: s ? enEscala(k, s[k]) : undefined }))} />}
    {u && <div className="ten-q" data-k={tramo(u)}><h3>{T.que[tramo(u)][0]}</h3><p>{T.que[tramo(u)][1]}</p><small>{T.fuente}</small></div>}
    {abre && <Dialogo titulo={T.titulo} onCerrar={() => setAbre(false)}><form onSubmit={enviar} noValidate><p>{T.ayuda}</p><div className="elige" role="group" aria-label={T.origen}>{DE.map((k) => <button type="button" key={k} aria-pressed={f.de === k} onClick={() => setF({ ...f, de: k })}>{T.de[k]}</button>)}</div><label className="campo">{T.alta}<input inputMode="text" maxLength={9} value={f.s} onChange={(x) => setF({ ...f, s: x.target.value })} /></label><label className="campo">{T.baja}<input inputMode="text" maxLength={9} value={f.d} onChange={(x) => setF({ ...f, d: x.target.value })} /></label>{e && <p className="error" role="alert">{e}</p>}<div className="acciones"><button type="button" className="b sec" onClick={() => setAbre(false)}>{t.comun.cancelar}</button><button className="b">{T.guardar}</button></div></form>
      {l.length > 0 && <table className="tabla sueltos"><tbody>{l.slice(0, 8).map((x) => <tr key={x.dia + x.de}><td>{fechaCorta(x.dia)}<small>{T.de[x.de]}</small></td><td>{ent(x.s)}/{ent(x.d)}</td><td><button type="button" className="b texto" aria-label={T.borrar(fechaCorta(x.dia))} onClick={() => quitarTension(x).then(cargar, () => setE(T.fallo))}>{t.comun.borrar}</button></td></tr>)}</tbody></table>}<p className="ayuda">{T.nota}</p></Dialogo>}</div>;
}
