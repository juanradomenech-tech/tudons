import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/es';
import { crono, ent, horaLocal, horasMin, km1 } from '../lib/formato';
import { useSesion } from '../lib/sesion';
import { cogerVuelta, desconectar, empezar, hayVuelta, terminar, useWhoop, type DiaWhoop, type EntrenoWhoop } from '../lib/whoop';
import { Dialogo } from './Dialogo';
const T = t.whoop;

export function ConexionWhoop() {
  const { n, uid } = useSesion(), w = useWhoop(), [abre, setAbre] = useState<null | 'conectar' | 'quitar'>(null), [e, setE] = useState(''), [dice, setDice] = useState(''), [ocupa, setOcupa] = useState(false), ref = useRef<HTMLElement>(null);
  useEffect(() => { if (!n || !uid || !hayVuelta()) return; const v = cogerVuelta()!; ref.current?.scrollIntoView({ block: 'center' }); if (!v.codigo) return setE(T.fallo);
    setOcupa(true); setDice(T.trayendo); terminar(n, v.codigo).then(() => setDice(T.fin), () => { setDice(''); setE(T.fallo); }).finally(() => setOcupa(false)); }, [n, uid]);
  if (!n || !uid || w === undefined) return null;
  const est = w?.estado, cierra = () => setAbre(null);
  const haz = async (f: () => Promise<unknown>, falla: string) => { cierra(); setE(''); setDice(''); setOcupa(true); try { await f(); } catch { setE(falla); setDice(''); } setOcupa(false); };
  return <section className="cuenta" ref={ref}><h2>{T.titulo}</h2>
    {est ? <p role="status">{est.error ? T.e[est.error] : est.completo ? T.alDia(horaLocal(est.ultima / 1000)) : T.preparando}</p> : <p>{T.ofrece}</p>}
    {e && <p className="error" role="alert">{e}</p>}{dice && <p role="status">{dice}</p>}
    <div className="acciones izq">{(!est || est.error === 'permiso') && <button className="b" disabled={ocupa} onClick={() => setAbre('conectar')}>{est ? T.otraVez : T.conectar}</button>}{est && <button className="b sec" disabled={ocupa} onClick={() => setAbre('quitar')}>{T.desconectar}</button>}</div>
    {abre === 'conectar' && <Dialogo titulo={T.aceptoT} onCerrar={cierra}><p>{T.acepto}</p><div className="acciones"><button className="b sec" onClick={cierra}>{t.comun.cancelar}</button><button className="b" onClick={() => haz(async () => { setDice(T.yendo); await empezar(n); }, T.fallo)}>{T.aceptoB}</button></div></Dialogo>}
    {abre === 'quitar' && <Dialogo titulo={T.quitarT} onCerrar={cierra}><p>{T.quitar}</p><div className="acciones"><button className="b sec" onClick={cierra}>{t.comun.cancelar}</button><button className="b rojo" onClick={() => haz(() => desconectar(n), T.falloQuitar)}>{T.desconectar}</button></div></Dialogo>}
  </section>;
}

export function ZonasWhoop({ e, d, conZonas }: { e: EntrenoWhoop | null; d: DiaWhoop | null; conZonas: boolean }) {
  const z = conZonas ? e?.z : undefined, tot = z?.reduce((a, b) => a + b, 0) ?? 0, tope = Math.max(1, ...(z ?? []));
  const f = ([[T.pulso, e?.med && `${ent(e.med)} lpm`], [T.pulsoMax, e?.max && `${ent(e.max)} lpm`], [T.esfuerzo, e?.esf !== undefined && `${km1(e.esf)} de 21`], [T.recDia, d?.r?.p !== undefined && `${ent(d.r.p)} %`], [T.suenoAntes, d?.s?.dur !== undefined && `${horasMin(d.s.dur * 60)} h`]] as [string, string | false | undefined][]).filter((x) => x[1]);
  return <>{z && tot > 0 && <section><h2>{T.zonas}</h2><ul className="zonas">{z.map((s, i) => <li key={i}><span>{T.nz[i]}</span><b>{crono(s)}<small>{Math.round((s / tot) * 100)} %</small></b><i style={{ ['--v' as string]: `${(s / tope) * 100}%` }} /></li>)}</ul><p className="ayuda">{T.notaZ}</p></section>}
    {f.length > 0 && <section><h2>{T.enSalida}</h2><table className="tabla sueltos"><tbody>{f.map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table>{e?.ini && e.fin && <p className="ayuda">{T.horario(horaLocal(e.ini / 1000), horaLocal(e.fin / 1000))}</p>}</section>}</>;
}
