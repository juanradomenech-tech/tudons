import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { diaLargo } from '../lib/formato';
import { ES_APP } from '../lib/nativo';
import { useSesion } from '../lib/sesion';
import { comprar, EULA, gestionar, precios, restaurar, type Plan } from '../lib/suscripcion';
const T = t.suscripcion;

/** Planes y botones. Solo se compra en la app de iPhone; en la web no hay enlaces de pago. */
function Planes() {
  const { n, uid } = useSesion(), [p, setP] = useState<Record<Plan, string> | null | undefined>(undefined), [plan, setPlan] = useState<Plan>('anual'), [ocupa, setOcupa] = useState(false), [e, setE] = useState('');
  useEffect(() => { precios().then(setP); }, []);
  if (!ES_APP) return <p>{T.enWeb}</p>; if (!n || !uid) return null;
  const haz = async (coger: () => Promise<string | null>, nada: string) => { setOcupa(true); setE(''); try { const jws = await coger(); if (!jws) setE(nada); else { const { error } = await n.llamar<{ error?: string }>('suscripcion', { jws }); if (error) setE(error === 'otra-cuenta' ? T.e.otraCuenta : T.e.otro); } } catch { setE(T.e.otro); } setOcupa(false); };
  return <div className="planes">{p === undefined ? <p role="status">{T.cargando}</p> : p === null ? <p role="alert">{T.e.precios}</p> : <>
    <fieldset><legend>{T.elige}</legend><div className="opciones">{(['anual', 'mensual'] as const).map((k) => <label key={k}><input type="radio" name="plan" checked={plan === k} onChange={() => setPlan(k)} /><span><b>{T.plan[k]}</b> {T.precio[k](p[k])}{k === 'anual' && <small>{T.ahorro}</small>}</span></label>)}</div></fieldset>
    <button className="b" disabled={ocupa} onClick={() => haz(() => comprar(plan, uid), '')}>{ocupa ? T.esperando : T.suscribirme}</button></>}
    <button className="b texto" disabled={ocupa} onClick={() => haz(restaurar, T.e.nada)}>{T.restaurar}</button>{e && <p className="error" role="alert">{e}</p>}
    <p className="ayuda">{T.letra} <Link to="/legal">{t.legal.titulo}</Link>. <a href={EULA} target="_blank" rel="noopener">{T.eula}</a>.</p></div>;
}
/** En Perfil. No aparece mientras el cobro está apagado. */
export function Suscripcion() {
  const { plan: s } = useSesion(), [e, setE] = useState(''); if (s.tipo === 'apagada' || s.tipo === 'sinCuenta') return null;
  return <section className="cuenta" id="suscripcion"><h2>{T.titulo}</h2>
    <p>{s.tipo === 'siempre' ? T.siempre : s.tipo === 'pagada' ? (s.renueva ? T.renueva : T.termina)(T.plan[s.plan!], diaLargo(s.hasta!)) : s.tipo === 'gratis' ? T.gratis(s.dias!, diaLargo(s.hasta!)) : T.fin}</p>
    {s.tipo === 'pagada' && !!s.guardado && <p>{t.amigos.guardados(s.guardado)}</p>}
    {s.tipo === 'pagada' ? ES_APP ? <div><button className="b sec" onClick={() => gestionar().catch(() => setE(T.e.gestionar))}>{T.gestionar}</button>{e && <p className="error" role="alert">{e}</p>}</div> : <p>{T.gestionarWeb}</p> : s.tipo !== 'siempre' && <Planes />}</section>;
}
/** Enseña el contenido si la persona puede usarlo; si no, explica qué hacer. */
export function ConPlan({ que, children }: { que: keyof typeof T.muro; children: ReactNode }) {
  const { plan: s } = useSesion(); if (s.puede) return <>{children}</>;
  return <main className="hoja estrecha"><h1>{T.muro[que]}</h1>{s.tipo === 'sinCuenta' ? <><p className="entradilla">{T.entra}</p><p className="acciones izq"><Link className="b" to="/entrar">{t.nube.registroB}</Link><Link className="b sec" to="/eventos">{t.comun.volver}</Link></p></> : <><p className="entradilla">{T.fin}</p><Planes /><p className="acciones izq"><Link className="b sec" to="/eventos">{t.comun.volver}</Link></p></>}</main>;
}
