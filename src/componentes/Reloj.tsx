import { useMemo, useState } from 'react';
import { t } from '../i18n/es';
import { diaLocal, ent, fechaCorta, km1 } from '../lib/formato';
import { elegirSerie } from '@tudons/core';
import { useReloj } from '../lib/salud';
import { Dato } from './Dato';
import { Tendencia } from './Tendencia';
const T = t.cuerpo, R = t.reloj, DIA = 864e5;
/** `suma`: se acumula durante el día, así que hoy no entra en la media. */
const M = [{ k: 'vo2', u: '', tx: km1 }, { k: 'rep', u: 'lpm', tx: ent }, { k: 'vfc', u: 'ms', tx: ent }, { k: 'resp', u: '', tx: km1 }, { k: 'o2', u: '%', tx: km1 }, { k: 'temp', u: '°C', tx: km1 }, { k: 'pas', u: '', tx: ent, suma: true }, { k: 'kcal', u: 'kcal', tx: ent, suma: true }] as const;
/** Lo que guardan en Apple Salud el reloj, la pulsera u otras apps. Solo en la app de iPhone. Con WHOOP conectado, lo suyo ya se ve en su apartado. */
export function Reloj({ sinWhoop }: { sinWhoop?: boolean }) {
  const d = useReloj(), [per, setPer] = useState(90), [cur, setCur] = useState<number | null>(null);
  const l = useMemo(() => { const hoy = diaLocal(Date.now() / 1000); return M.flatMap((m) => { const de = elegirSerie((d?.[m.k] ?? []).filter((s) => !(sinWhoop && /whoop/i.test(s.fuente))), Date.now()), p = (de?.dias ?? []).map(([z, v]) => ({ t: z + DIA / 2, v })).sort((a, b) => a.t - b.t); if (!p.length) return [];
    const u = p[p.length - 1], esHoy = diaLocal(u.t / 1000) === hoy, cerrados = 'suma' in m && esHoy ? p.slice(0, -1) : p, ant = p.filter((x) => x !== u && u.t - x.t <= 30.5 * DIA), media = ant.length >= 7 ? ant.reduce((a, x) => a + x.v, 0) / ant.length : null;
    return [{ m, u, esHoy, cerrados, media, de: de!.fuente }]; }); }, [d, sinWhoop]);
  if (!d) return null;
  const ahora = Date.now(), primero = Math.min(ahora - 7 * DIA, ...l.map((x) => x.cerrados[0]?.t ?? ahora)), desde = Math.max(primero, ahora - per * DIA);
  return <section className="bloque reloj"><h2>{R.titulo}</h2>{!l.length ? <p className="ayuda">{R.vacio}</p> : <>
    <dl className="datos">{l.map(({ m, u, esHoy, media }) => <Dato key={m.k} n={`${R.n[m.k]}${esHoy ? ('suma' in m ? R.hastaAhora : '') : `, ${fechaCorta(diaLocal(u.t / 1000))}`}${media === null ? '' : `. ${t.whoop.media(`${m.tx(media)}${m.u ? `\u00a0${m.u}` : ''}`)}`}`} v={m.tx(u.v)} u={m.u || undefined} />)}</dl>
    <p className="ayuda">{[...new Set(l.map((x) => x.de))].map((f) => R.de(f, l.filter((x) => x.de === f).map((x) => R.n[x.m.k]))).join(' ')}</p><p className="ayuda">{R.nota}</p>
    <div className="elige" role="group" aria-label={T.periodo}>{[30, 90, 365].map((x) => <button key={x} aria-pressed={per === x} onClick={() => { setPer(x); setCur(null); }}>{T.p[x]}</button>)}</div>{ahora - desde > 120 * DIA && <p className="ayuda">{T.semanal}</p>}
    <div className="graficas tendencias">{l.filter((x) => x.cerrados.length > 1).map(({ m, cerrados }) => <Tendencia key={m.k} titulo={R.n[m.k]} unidad={m.u} p={cerrados} desde={desde} hasta={ahora} texto={m.tx} desdeCero={'suma' in m} cur={cur} onCur={setCur} conFechas />)}</div></>}</section>;
}
