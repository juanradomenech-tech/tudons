import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FASES } from '@tudons/core';
import { t } from '../i18n/es';
import { crono, diaLocal, ent, fechaCorta, horaLocal, horasMin, km1 } from '../lib/formato';
import { useSesion } from '../lib/sesion';
import { cogerVuelta, desconectar, diasOrdenados, empezar, hayVuelta, terminar, useWhoop, mediaDe, type DatosWhoop, type DiaWhoop, type EntrenoWhoop } from '../lib/whoop';
import { Arcos } from './Arcos';
import { arcosDia } from './arcosDia';
import { Conector } from './Conector';
import { Dato } from './Dato';
import { Dialogo } from './Dialogo';
const T = t.whoop;

export function ConexionWhoop() {
  const { n, uid } = useSesion(), w = useWhoop(), [abre, setAbre] = useState<null | 'conectar' | 'quitar'>(null), [e, setE] = useState(''), [dice, setDice] = useState(''), [ocupa, setOcupa] = useState(false), ref = useRef<HTMLLIElement>(null);
  useEffect(() => { if (!n || !uid || !hayVuelta()) return; const v = cogerVuelta()!; ref.current?.scrollIntoView({ block: 'center' }); if (!v.codigo) return setE(T.fallo);
    setOcupa(true); setDice(T.trayendo); terminar(n, v.codigo).then(() => setDice(T.fin), () => { setDice(''); setE(T.fallo); }).finally(() => setOcupa(false)); }, [n, uid]);
  if (!n || !uid || w === undefined) return null;
  const est = w?.estado, cierra = () => setAbre(null);
  const haz = async (f: () => Promise<unknown>, falla: string) => { cierra(); setE(''); setDice(''); setOcupa(true); try { await f(); } catch (x) { setE((x as Error)?.message === 'lleno' ? T.lleno : falla); setDice(''); } setOcupa(false); };
  return <><Conector id="whoop" r={ref} nombre={T.titulo} bien={!!est && !est.error} estado={est ? (est.error ? T.e[est.error] : est.completo ? T.alDia(horaLocal(est.ultima / 1000)) : T.preparando) : ''} txt={T.ofrece}>
    {(!est || est.error === 'permiso') && <button className="b" disabled={ocupa} onClick={() => setAbre('conectar')}>{est ? T.otraVez : T.conectar}</button>}{est && <><Link className="b sec" to="/">{t.conectores.verCuerpo}</Link><button className="b texto" disabled={ocupa} onClick={() => setAbre('quitar')}>{T.desconectar}</button></>}
    {e && <p className="error" role="alert">{e}</p>}{dice && <p role="status">{dice}</p>}</Conector>
    {abre === 'conectar' && <Dialogo titulo={T.aceptoT} onCerrar={cierra}><p>{T.acepto}</p><div className="acciones"><button className="b sec" onClick={cierra}>{t.comun.cancelar}</button><button className="b" onClick={() => haz(async () => { setDice(T.yendo); await empezar(n); }, T.fallo)}>{T.aceptoB}</button></div></Dialogo>}
    {abre === 'quitar' && <Dialogo titulo={T.quitarT} onCerrar={cierra}><p>{T.quitar}</p><div className="acciones"><button className="b sec" onClick={cierra}>{t.comun.cancelar}</button><button className="b rojo" onClick={() => haz(() => desconectar(n), T.falloQuitar)}>{T.desconectar}</button></div></Dialogo>}
  </>;
}

/** Todo lo que WHOOP sabe de una salida: el entreno, cómo llegaba y cómo amaneció al día siguiente. */
export function SalidaWhoop({ w, e, d, inicio }: { w: DatosWhoop; e: EntrenoWhoop | null; d: DiaWhoop | null; inicio: number }) {
  const l = diasOrdenados(w).filter((x) => x.r || x.s), primero = l[l.length - 1]; if (!primero) return null;
  if (!d && !e) return inicio * 1000 < primero.c!.ini! ? <section className="wh-salida"><h2>{T.enSalida}</h2><p className="ayuda">{T.antesDe(fechaCorta(diaLocal((primero.s?.fin ?? primero.c!.ini!) / 1000)))}</p></section> : null;
  const i = d ? l.indexOf(d) : -1, sig = i > 0 && l[i - 1].c!.ini! - d!.c!.ini! < 1.6 * 864e5 ? l[i - 1] : null;
  // Cada dato, con la media de los 30 días de antes al lado: solo así se sabe si era bueno o malo.
  const prev = i >= 0 ? l.slice(i + 1, i + 31) : [], mRec = mediaDe(prev, (x) => x.r?.p), arriba = d ? arcosDia(d, prev, ['vfc', 'rep', 'sue']) : [], abajo = d ? arcosDia(d, prev, ['rend', 'resp', 'o2', 'piel', 'esf', 'pas']) : [];
  const fases = FASES.flatMap((f) => { const v = d?.s?.[f]; return v === undefined ? [] : [{ f, v, m: mediaDe(prev, (x) => x.s?.[f]) }]; }), largo = Math.max(1, ...fases.flatMap((x) => [x.v, x.m ?? 0])), hm = (v: number) => `${horasMin(v * 60)} h`;
  const z = e?.z, tot = z?.reduce((a, b) => a + b, 0) ?? 0, tope = Math.max(1, ...(z ?? []));
  return <section className="wh-salida"><h2>{T.enSalida}</h2><dl className="datos">{e?.med && <Dato n={T.pulso} v={ent(e.med)} u="lpm" />}{e?.max && <Dato n={T.pulsoMax} v={ent(e.max)} u="lpm" />}{e?.esf !== undefined && <Dato q="esf" n={T.esfuerzo} v={km1(e.esf)} />}{e?.kj !== undefined && <Dato n={T.kcal} v={ent(e.kj / 4.184)} u="kcal" />}{d?.r?.p !== undefined && <Dato q="rec" n={T.recDia + (mRec === null ? '' : `. ${T.media(`${ent(mRec)} %`)}`)} v={ent(d.r.p)} u="%" />}</dl>
    {d && (arriba.length > 0 || fases.length > 0 || abajo.length > 0) && <div className="wh-dia"><h3>{T.antesS}</h3>{arriba.length > 0 && <Arcos l={arriba} />}
      {fases.length > 0 && <><h3>{T.fasesS}</h3><ul className="fases con-barra">{fases.map(({ f, v, m }) => <li key={f} data-f={f}><span>{t.cuerpo.fase[f]}</span><b>{hm(v)}</b><i style={{ ['--v' as string]: `${(v / largo) * 100}%` }}>{m !== null && <u style={{ left: `${(m / largo) * 100}%` }} />}</i>{m !== null && <small>{T.media(hm(m))}</small>}</li>)}</ul></>}
      {abajo.length > 0 && <Arcos l={abajo} />}<p className="ayuda">{T.leeArcos}</p>{sig?.r?.p !== undefined && <p>{T.manana}: <b>{ent(sig.r.p)} %</b></p>}</div>}
    {z && tot > 0 && <div className="wh-z"><h3>{T.zonas}</h3><ul className="zonas">{z.map((s, k) => <li key={k}><span>{T.nz[k]}</span><b>{crono(s)}<small>{Math.round((s / tot) * 100)} %</small></b><i style={{ ['--v' as string]: `${(s / tope) * 100}%` }} /></li>)}</ul><p className="ayuda">{T.notaZ}</p></div>}
    <p className="ayuda">{e?.ini && e.fin ? T.horario(horaLocal(e.ini / 1000), horaLocal(e.fin / 1000)) : T.noEntreno}</p></section>;
}
