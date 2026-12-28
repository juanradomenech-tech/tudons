import { useEffect, useState, type FormEvent } from 'react';
import { t } from '../i18n/es';
import { fechaCorta, hoyIso, km1 } from '../lib/formato';
import { useSesion } from '../lib/sesion';
import { Dato } from './Dato';
import { Dialogo } from './Dialogo';
const T = t.cuerpo.hs, signo = (x: number) => `${x > 0 ? '+' : ''}${km1(x)}`, num = (s: string) => (/^\s*[-−]?\d+([.,]\d+)?\s*$/.test(s) ? Number(s.trim().replace('−', '-').replace(',', '.')) : NaN);
/** WHOOP no lo da por su API (comprobado el 27-12-2026): se apunta a mano. */
export function Healthspan() {
  const { n, uid } = useSesion(), [d, setD] = useState<Record<string, { edad: number; ritmo: number }> | null>(null), [abre, setAbre] = useState(false), [f, setF] = useState({ edad: '', ritmo: '' }), [e, setE] = useState('');
  useEffect(() => { if (n && uid) return n.oir<Record<string, { edad: number; ritmo: number }>>(`healthspan/${uid}`, setD, () => setD(null)); }, [n, uid]);
  if (!n || !uid) return null;
  const l = Object.entries(d ?? {}).sort(([a], [b]) => (a < b ? 1 : -1)), [u, ant] = l;
  const enviar = async (x: FormEvent) => { x.preventDefault(); const edad = num(f.edad), ritmo = num(f.ritmo); if (!(edad >= 10 && edad <= 120 && ritmo >= -5 && ritmo <= 5)) return setE(T.mal); try { await n.poner({ [`healthspan/${uid}/${hoyIso()}`]: { edad, ritmo } }); setAbre(false); setF({ edad: '', ritmo: '' }); setE(''); } catch { setE(T.fallo); } };
  return <section className="bloque"><h2>{T.titulo}</h2>
    {u && <dl className="datos"><Dato q="hsEdad" n={`${T.edad}${ant ? `. ${T.dif(signo(u[1].edad - ant[1].edad))}` : ''}`} v={km1(u[1].edad)} /><Dato q="hsRitmo" n={`${T.ritmo}${ant ? `. ${T.dif(signo(u[1].ritmo - ant[1].ritmo))}` : ''}`} v={km1(u[1].ritmo)} u="x" /></dl>}
    {l.length > 0 && <table className="tabla sueltos"><thead><tr><th scope="col">{T.fecha}</th><th scope="col">{T.corto[0]}</th><th scope="col">{T.corto[1]}</th><th /></tr></thead><tbody>{l.slice(0, 8).map(([k, x]) => <tr key={k}><td>{fechaCorta(k)}</td><td>{km1(x.edad)}</td><td>{km1(x.ritmo)}</td><td><button className="b texto" aria-label={T.borrar(fechaCorta(k))} onClick={() => n.poner({ [`healthspan/${uid}/${k}`]: null }).catch(() => setE(T.fallo))}>{t.comun.borrar}</button></td></tr>)}</tbody></table>}
    <p className="ayuda">{T.txt}</p><div className="acciones izq"><button className="b sec" onClick={() => { setE(''); setAbre(true); }}>{T.apuntar}</button></div>
    {abre && <Dialogo titulo={T.titulo} onCerrar={() => setAbre(false)}><form onSubmit={enviar} noValidate><p>{T.ayuda}</p><label className="campo">{T.edad}<input inputMode="decimal" maxLength={5} value={f.edad} onChange={(x) => setF({ ...f, edad: x.target.value })} /></label><label className="campo">{T.ritmo}<input maxLength={5} value={f.ritmo} onChange={(x) => setF({ ...f, ritmo: x.target.value })} /></label>{e && <p className="error" role="alert">{e}</p>}<div className="acciones"><button type="button" className="b sec" onClick={() => setAbre(false)}>{t.comun.cancelar}</button><button className="b">{T.guardar}</button></div></form></Dialogo>}
  </section>;
}
