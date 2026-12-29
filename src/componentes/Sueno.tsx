import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { diaLocal, ent, fechaCorta, horaLocal, horasMin, hoyIso } from '../lib/formato';
import { deSueno } from '../lib/frases';
import { HAY_SALUD, useNoches } from '../lib/salud';
import type { DiaWhoop } from '../lib/whoop';
import type { NocheDia } from '@tudons/core';
import { Arcos, type Arco } from './Arcos';
import { Fases, Hipnograma } from './Hipnograma';
import { MesSueno, Rosco } from './MesSueno';
const T = t.cuerpo, hm = (x: number) => horasMin(x * 60);
type S = NonNullable<DiaWhoop['s']>;
const FILAS: [k: keyof S, tx: (x: number) => string, u?: string][] = [['rend', ent, '%'], ['ef', ent, '%'], ['cons', ent, '%'], ['nec', hm, 'h'], ['deu', hm, 'h'], ['int', ent], ['cic', ent]];
/** Lo que dice WHOOP de la noche elegida en el gráfico, con la media de ese mes. Lo que no es un tanto por ciento se mide contra la noche más alta del mes. */
function NocheW({ dia, de, mes }: { dia: string; de: Map<string, S>; mes: string[] }) {
  const s = de.get(dia); if (!s) return null; const du = mes.flatMap((d) => de.get(d)?.dur ?? []), md = du.reduce((a, b) => a + b, 0) / du.length;
  const l: Arco[] = [{ k: 'dur', n: T.dormidoN, v: hm(s.dur!), u: 'h', de: T.mediaN(`${hm(md)} h`), f: s.dur! / (s.nec || Math.max(...du)), raya: md / (s.nec || Math.max(...du)), mas: [] }, ...FILAS.flatMap(([k, tx, u]): Arco[] => { const v = mes.map((d) => de.get(d)?.[k]).filter((x): x is number => typeof x === 'number'), x = s[k]; if (!v.length) return []; const m = v.reduce((a, b) => a + b, 0) / v.length, tope = u === '%' ? 100 : Math.max(...v) * 1.05 || 1; return [{ k, n: T.nocheN[k as 'rend'], v: x === undefined ? '–' : tx(x), u: x === undefined ? undefined : u, de: T.mediaN(`${tx(m)}${u ? ` ${u}` : ''}`), f: x === undefined ? undefined : x / tope, raya: m / tope, mas: [] }]; })];
  return <div className="noche-w"><h3>{T.nocheDel(fechaCorta(dia))}</h3><Arcos l={l} /><p className="ayuda">{T.corteN}</p></div>;
}
/** La noche: minuto a minuto con Apple Salud (solo en la app) o, si no, con los totales de WHOOP, que no da más detalle. */
export function Sueno({ s, dias }: { s?: DiaWhoop['s']; dias?: DiaWhoop[] }) {
  const a = useNoches(), [k, setK] = useState(0), n = a.noches?.[Math.min(k, a.noches.length - 1)], hayW = !!s && [s.lig, s.prof, s.rem].some(Boolean);
  // El mes sale de una sola fuente: WHOOP si está conectado, que tiene todo el historial; si no, Apple Salud.
  const deW = !!dias?.some((d) => d.s?.fin && d.s.dur), mes = useMemo((): NocheDia[] => deW ? dias!.flatMap(({ s: x }) => (x?.fin && x.dur ? [{ dia: diaLocal(x.fin / 1000), min: { des: x.des ?? 0, rem: x.rem ?? 0, lig: x.lig ?? 0, prof: x.prof ?? 0 } }] : [])) : (a.noches ?? []).filter((x) => !x.sinFases).map((x) => ({ dia: diaLocal(x.fin / 1000), min: x.min })), [dias, a.noches, deW]);
  const porDia = useMemo(() => new Map((dias ?? []).flatMap(({ s: x }) => (x?.fin && x.dur ? [[diaLocal(x.fin / 1000), x] as const] : [])).reverse()), [dias]);
  if (!hayW && !(HAY_SALUD && a.si)) return null;
  const fr = deSueno(mes, hoyIso()), horario = (i: number, f: number, d: number) => <p>{T.horario(horaLocal(i / 1000), horaLocal(f / 1000))}. {T.dormido}: {T.durF(Math.round(d))}.</p>, dia = n && diaLocal(n.fin / 1000);
  return <section className="bloque sueno-b"><h2>{n && k > 0 ? T.nocheDel(fechaCorta(dia!)) : T.sueno}</h2>{fr && <p className="frase">{T.fraseS(T.durF(Math.round(fr.media)), fr.cortas, fr.n)}</p>}
    {n ? <><div className="noche-cab">{horario(n.ini, n.fin, n.dormido)}<div className="acciones izq"><button className="b sec" disabled={k >= a.noches!.length - 1} onClick={() => setK(k + 1)}>{T.antes}</button><button className="b sec" disabled={k === 0} onClick={() => setK(k - 1)}>{T.despues}</button></div></div>
      {n.sinFases ? <Fases barras min={n.min.des ? { des: n.min.des } : {}} dor={n.dormido} /> : <div className="noche"><Hipnograma key={n.ini} n={n} /><Fases min={n.min} /></div>}{!n.sinFases && <Rosco min={n.min} dormido={n.dormido} />}<p className="ayuda">{T.fuenteS(n.fuente)}{n.sinFases && ` ${T.sinFases}`}</p></>
      : hayW && <>{s!.ini && s!.fin && horario(s!.ini, s!.fin, s!.dur ?? 0)}<div className="sueno-dos"><Fases barras min={{ des: s!.des, rem: s!.rem, lig: s!.lig, prof: s!.prof }} /><Rosco min={{ des: s!.des, rem: s!.rem, lig: s!.lig, prof: s!.prof }} dormido={s!.dur ?? 0} /></div></>}
    {HAY_SALUD && !a.si && <p className="ayuda">{T.minuto} <Link to="/conectores">{T.conectaS}</Link>.</p>}
    {a.mal ? <p className="error" role="alert">{T.malS}</p> : a.si && a.noches?.length === 0 && <p className="ayuda">{T.vaciaS}</p>}
    {!HAY_SALUD && <p className="ayuda">{T.soloW}</p>}
    <MesSueno l={mes} fuente={deW ? T.fuenteW : ''} pie={deW ? (dia, m) => <NocheW dia={dia} de={porDia} mes={m} /> : undefined} /></section>;
}
