import { AvisoAmigos } from '../componentes/Amigos';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Arcos } from '../componentes/Arcos';
import { arcosDia, h, kcal, M } from '../componentes/arcosDia';
import { Avisos } from '../componentes/Avisos';
import { Indice } from '../componentes/Indice';
import { Bienvenida } from '../componentes/Bienvenida';
import { Equilibrio } from '../componentes/Equilibrio';
import { IndiceTudons } from '../componentes/IndiceTudons';
import { TiempoAqui } from '../componentes/TiempoAqui';
import { Anios } from '../componentes/Anios';
import { Curva } from '../componentes/Curva';
import { Carga, Consejo, useCargas, type Cargas } from '../componentes/Forma';
import { Healthspan } from '../componentes/Healthspan';
import { Intensidad } from '../componentes/Intensidad';
import { Anillos } from '../componentes/Anillos';
import { Latido } from '../componentes/Latido';
import { TuDia } from '../componentes/TuDia';
import { Preguntame } from '../componentes/Pregunta';
import { PicoForma, usePlan } from '../componentes/PicoForma';
import { Potencia } from '../componentes/Potencia';
import { Reloj } from '../componentes/Reloj';
import { Sueno } from '../componentes/Sueno';
import { Tendencia, type Punto } from '../componentes/Tendencia';
import { t } from '../i18n/es';
import { diaLocal, diasHasta, ent, fechaCorta, horaLocal, horasMin, hoyIso, km1 } from '../lib/formato';
import { alLlegar } from '../lib/cambios';
import { leerEventos, repartir, type Evento } from '../lib/eventos';
import { hechosHoy } from '../lib/realizado';
import { Seguidos } from '../componentes/Seguidos';
import { useSesion } from '../lib/sesion';
import { diasOrdenados, mediaDe, useWhoop, type DatosWhoop } from '../lib/whoop';
const T = t.cuerpo, W = t.whoop, DIA = 864e5;

export function Cuerpo() {
  const { n, uid, cargando } = useSesion(), w = useWhoop(), c = useCargas(), p = usePlan(c, w);
  useEffect(() => { document.title = t.app; }, []);
  return <main className="hoja cuerpo-p"><h1>{T.titulo}</h1><p className="entradilla">{T.intro}</p><AvisoAmigos />{uid && w && <IndiceTudons w={w} c={c} />}{uid && w && <Equilibrio w={w} />}<TiempoAqui ss={c.ss} /><Indice /><Proximo /><Seguidos />
    {!uid ? !cargando && <div className="guardado"><div><p>{T.sinCuenta}</p></div><Link className="b" to="/entrar">{t.nube.registroB}</Link></div> : <>{w?.dias && Object.keys(w.dias).length > 0 ? <><Consejo w={w} c={c} hoyPlan={p.hoyPlan} /><TuDia c={c} w={w} p={p}><Cifras w={w} /></TuDia><Anillos /><Avisos c={c} w={w} /><Datos w={w} c={c} pico={<PicoForma c={c} w={w} p={p} />} /></> : <><TuDia c={c} w={w} p={p} /><Anillos /><Avisos c={c} /><Sueno />{w?.estado && <Healthspan />}<PicoForma c={c} w={w} p={p} /><Reloj /><Bici c={c} /></>}{w !== undefined && !w?.estado && <div className="guardado"><div><p>{T.conecta}</p></div><Link className="b" to="/conectores">{t.menu.conectores}</Link></div>}</>}
    {n === null && !cargando && <p className="error">{t.nube.sinConexion}</p>}{!!c.ss?.length && <Preguntame w={w} c={c} />}<Bienvenida /></main>;
}
/** El evento que viene, a un toque. Sin ninguno, invita a crearlo. */
function Proximo() {
  const [e, setE] = useState<Evento | null | undefined>();
  useEffect(() => { const f = () => { leerEventos().then(async (l) => setE(repartir(l, hoyIso(), await hechosHoy(l)).proximos[0] ?? null), () => setE(null)); }; f(); return alLlegar(f); }, []);
  if (e === undefined) return null; const d = e && diasHasta(e.fecha);
  return <Link className="proximo" to={e ? `/evento/${e.id}` : '/nuevo'}><span>{e ? T.proximo : T.sinProximo}</span><b>{e ? e.nombre : t.inicio.crear}</b>{e && <small>{d === 0 ? t.inicio.hoy : d === 1 ? t.inicio.manana : t.inicio.faltan(d!)}. {km1(e.recorrido.distanciaKm)} km</small>}</Link>;
}
/** Lo que sale solo de las salidas, sin reloj ni pulsera. */
const Bici = ({ c }: { c: Cargas }) => <><Curva c={c} conHoy /><Latido c={c} /><Intensidad c={c} /><Anios c={c} /><Potencia c={c} /></>;
/** Lo que mide WHOOP y no sale en los arcos de arriba. Si la noche de hoy aún no ha llegado, salen los de la última, con su fecha, también el sueño y la recuperación. */
function Cifras({ w }: { w: DatosWhoop }) {
  const l = useMemo(() => diasOrdenados(w).filter((d) => d.r || d.s), [w]), i = l.findIndex((d) => d.r?.p !== undefined || d.s?.dur !== undefined); if (i < 0) return null;
  const d = l[i], ant = l.slice(i + 1, i + 31), dia = diaLocal((d.s?.fin ?? d.c!.ini!) / 1000), hoy = dia === hoyIso();
  return <div className="cifras-h">{!hoy && <h3>{W.dia(fechaCorta(dia))}</h3>}<Arcos l={arcosDia(d, ant, [...(hoy ? [] : ['rec', 'sue']), 'vfc', 'rep', 'resp', 'o2', 'piel', 'esf', 'pas', 'kcal'])} /></div>;
}
/** `pico` va detrás del sueño y de Healthspan. */
function Datos({ w, c: cg, pico }: { w: DatosWhoop; c: Cargas; pico: ReactNode }) {
  const l = useMemo(() => diasOrdenados(w), [w]), [per, setPer] = useState(90), [cur, setCur] = useState<number | null>(null), [ver, setVer] = useState(8);
  const series = useMemo(() => M.map((m) => ({ m, p: l.flatMap((d): Punto[] => { const v = m.f(d); return typeof v === 'number' ? [{ t: d.s?.fin ?? d.c!.ini! + DIA / 3, v }] : []; }) })).filter((x) => x.p.length > 1), [l]);
  const entr = useMemo(() => Object.entries(w.entrenos ?? {}).filter(([, e]) => e.ini && e.fin).sort(([, a], [, b]) => b.ini! - a.ini!), [w]);
  const i = l.findIndex((d) => d.r?.p !== undefined || d.s?.dur !== undefined); if (i < 0) return <><Sueno /><Healthspan />{pico}<Reloj sinWhoop /><Carga w={w} c={cg} /><Bici c={cg} /></>;
  const d = l[i], s = d.s;
  const ahora = Date.now(), primero = Math.min(...l.filter((x) => x.r || x.s).map((x) => x.c!.ini!)), desde = per ? Math.max(primero, ahora - per * DIA) : primero;
  const lim = [ahora - 30 * DIA, ahora - 60 * DIA], en = (a: number, b: number) => l.filter((x) => x.c!.ini! >= a && x.c!.ini! < b), cols = [en(lim[0], ahora), en(lim[1], lim[0]), l], sie = Object.values(w.siestas ?? {}).filter((x) => (x.ini ?? 0) > lim[0] && x.dur);
  return <>
    <Sueno s={s} dias={l} />
    <Healthspan />
    {pico}
    <Reloj sinWhoop />
    <Carga w={w} c={cg} />
    <Curva c={cg} w={w} />
    <Latido c={cg} w={w} />
    <Intensidad c={cg} />
    <section className="bloque"><h2>{T.evolucion}</h2><div className="elige" role="group" aria-label={T.periodo}>{[30, 90, 365, 0].map((x) => <button key={x} aria-pressed={per === x} onClick={() => { setPer(x); setCur(null); }}>{T.p[x]}</button>)}</div>{ahora - desde > 120 * DIA && <p className="ayuda">{T.semanal}</p>}
      <div className="graficas tendencias">{series.map(({ m, p }) => <Tendencia key={m.k} titulo={m.n} unidad={m.u} p={p} desde={desde} hasta={ahora} texto={m.tx} desdeCero={m.cero} cur={cur} onCur={setCur} conFechas />)}</div>
      <details className="ver-t"><summary>{T.medias}</summary><div className="rueda"><table className="tabla"><thead><tr><th scope="col">{T.dato}</th>{T.col.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{series.map(({ m }) => <tr key={m.k}><td>{m.n}{m.u && <small> ({m.u})</small>}</td>{cols.map((c, j) => { const v = mediaDe(c, m.f); return <td key={j}>{v === null ? '–' : m.tx(v)}</td>; })}</tr>)}</tbody></table></div></details>{sie.length > 0 && <p className="ayuda">{T.siestas(ent(sie.length), h(sie.reduce((a, x) => a + x.dur!, 0) / sie.length))}</p>}</section>
    {entr.length > 0 && <section className="bloque"><h2>{T.entrenos}</h2><ul className="fuentes">{entr.slice(0, ver).map(([id, e]) => <li key={id}><b>{t.deportes[e.dep ?? ''] ?? (e.dep ? e.dep.replace(/[-_]/g, ' ') : t.deportes.otro)}</b><small>{fechaCorta(diaLocal(e.ini! / 1000))}, {horaLocal(e.ini! / 1000)}. {horasMin((e.fin! - e.ini!) / 1000)} h</small><small>{[e.esf !== undefined && `${W.esf0} ${km1(e.esf)}`, e.med && `${ent(e.med)} lpm (${W.maximo} ${ent(e.max ?? e.med)})`, e.kj && `${ent(kcal(e.kj))} kcal`, e.dist && e.dist > 100 && `${km1(e.dist / 1000)} km`].filter(Boolean).join('. ')}</small></li>)}</ul>{entr.length > ver && <div className="acciones izq"><button className="b sec" onClick={() => setVer(ver + 20)}>{T.mas}</button></div>}</section>}
    <Anios c={cg} />
    <Potencia c={cg} />
  </>;
}
