import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { diaLocal, fechaCorta, horaLocal, hoyIso } from '../lib/formato';
import { deSueno } from '../lib/frases';
import { HAY_SALUD, useNoches } from '../lib/salud';
import type { DiaWhoop } from '../lib/whoop';
import type { NocheDia } from '@tudons/core';
import { Fases, Hipnograma } from './Hipnograma';
import { MesSueno, Rosco } from './MesSueno';
const T = t.cuerpo;
/** La noche: minuto a minuto con Apple Salud (solo en la app) o, si no, con los totales de WHOOP, que no da más detalle. */
export function Sueno({ s, tabla, dias }: { s?: DiaWhoop['s']; tabla?: [string, string][]; dias?: DiaWhoop[] }) {
  const a = useNoches(), [k, setK] = useState(0), n = a.noches?.[Math.min(k, a.noches.length - 1)], hayW = !!s && [s.lig, s.prof, s.rem].some(Boolean);
  // El mes sale de una sola fuente: WHOOP si está conectado, que tiene todo el historial; si no, Apple Salud.
  const deW = !!dias?.some((d) => d.s?.fin && d.s.dur), mes = useMemo((): NocheDia[] => deW ? dias!.flatMap(({ s: x }) => (x?.fin && x.dur ? [{ dia: diaLocal(x.fin / 1000), min: { des: x.des ?? 0, rem: x.rem ?? 0, lig: x.lig ?? 0, prof: x.prof ?? 0 } }] : [])) : (a.noches ?? []).filter((x) => !x.sinFases).map((x) => ({ dia: diaLocal(x.fin / 1000), min: x.min })), [dias, a.noches, deW]);
  if (!hayW && !(HAY_SALUD && a.si)) return null;
  const fr = deSueno(mes, hoyIso()), horario = (i: number, f: number, d: number) => <p>{T.horario(horaLocal(i / 1000), horaLocal(f / 1000))}. {T.dormido}: {T.durF(Math.round(d))}.</p>, dia = n && diaLocal(n.fin / 1000);
  const detalle = tabla && tabla.length > 0 && <div>{n && <h3>{T.segunW}</h3>}<table className="tabla sueltos"><tbody>{tabla.map(([x, v]) => <tr key={x}><td>{x}</td><td>{v}</td></tr>)}</tbody></table></div>;
  return <section className="bloque sueno-b"><h2>{n && k > 0 ? T.nocheDel(fechaCorta(dia!)) : T.sueno}</h2>{fr && <p className="frase">{T.fraseS(T.durF(Math.round(fr.media)), fr.cortas, fr.n)}</p>}
    {n ? <><div className="noche-cab">{horario(n.ini, n.fin, n.dormido)}<div className="acciones izq"><button className="b sec" disabled={k >= a.noches!.length - 1} onClick={() => setK(k + 1)}>{T.antes}</button><button className="b sec" disabled={k === 0} onClick={() => setK(k - 1)}>{T.despues}</button></div></div>
      {n.sinFases ? <Fases barras min={n.min.des ? { des: n.min.des } : {}} dor={n.dormido} /> : <div className="noche"><Hipnograma key={n.ini} n={n} /><Fases min={n.min} /></div>}{!n.sinFases && <Rosco min={n.min} dormido={n.dormido} />}<p className="ayuda">{T.fuenteS(n.fuente)}{n.sinFases && ` ${T.sinFases}`}</p></>
      : hayW && <>{s!.ini && s!.fin && horario(s!.ini, s!.fin, s!.dur ?? 0)}<div className="sueno-dos"><Fases barras min={{ des: s!.des, rem: s!.rem, lig: s!.lig, prof: s!.prof }} /><Rosco min={{ des: s!.des, rem: s!.rem, lig: s!.lig, prof: s!.prof }} dormido={s!.dur ?? 0} /></div></>}
    {HAY_SALUD && !a.si && <p className="ayuda">{T.minuto} <Link to="/conectores">{T.conectaS}</Link>.</p>}
    {a.mal ? <p className="error" role="alert">{T.malS}</p> : a.si && a.noches?.length === 0 && <p className="ayuda">{T.vaciaS}</p>}
    {!HAY_SALUD && <p className="ayuda">{T.soloW}</p>}
    <MesSueno l={mes} fuente={deW ? T.fuenteW : ''} />{k === 0 && detalle}</section>;
}
