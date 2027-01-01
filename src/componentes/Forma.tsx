import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { aUtc, type Ciclista } from '@tudons/core';
import { t } from '../i18n/es';
import { alLlegar } from '../lib/cambios';
import { conSigno, diaLocal, diasHasta, ent, horaLocal, horasMin, hoyIso, km1 } from '../lib/formato';
import { curva, frescor } from '../lib/forma42';
import { deCarga } from '../lib/frases';
import { cargas, diaDespues, forma, periodos, type Nivel, type Semana, type Senal } from '../lib/forma';
import { noche as deNoche, recomienda, type Noche, type Recomienda } from '../lib/hoy';
import type { Hoy } from '../lib/pico';
import { deducir, leerCiclista, leerSalidas, type Salida } from '../lib/salidas';
import { diasOrdenados, useWhoop, type DatosWhoop } from '../lib/whoop';
import { useEventoCerca } from './Curva';
import { Que } from './Duda';
import { Garmin } from './Garmin';
import { MesDatos } from './MesDatos';
import { Paneles, type Serie } from './Paneles';
const T = t.forma, N = { semana: 8, mes: 12 }, h = (min: number) => `${horasMin(min * 60)} h`;
/** Las salidas de este dispositivo y el FTP con el que se calcula su carga. */
export function useCargas() {
  const [v, setV] = useState<{ ss: Salida[]; yo: Ciclista } | null>(null), cargar = () => { Promise.all([leerSalidas(), leerCiclista()]).then(([ss, yo]) => setV({ ss: ss.filter((s) => !s.ejemplo), yo }), () => {}); };
  useEffect(() => { cargar(); return alLlegar(cargar); }, []);
  const w = useWhoop(), cs = useMemo(() => { if (!v) return []; const d = deducir(v.ss); return cargas(v.ss, v.yo.ftp || d.aparato.ftp || d.ftp, w); }, [v, w]); return { ss: v?.ss ?? null, yo: v?.yo ?? null, cs, cargar };
}
const Q: Partial<Record<Senal['k'], string>> = { rec: 'rec', vfc: 'vfc', rep: 'rep', carga: 'carga', fresc: 'frescura', deuda: 'deuda' };
export const texto = (s: Senal) => { const n = s.normal ?? 0; return s.k === 'rec' ? T.s.rec(ent(s.ahora)) : s.k === 'vfc' ? T.s.vfc(ent(s.ahora), ent(n)) : s.k === 'rep' ? T.s.rep(ent(s.ahora), ent(n)) : s.k === 'sueno' ? T.s.sueno(h(s.ahora), h(n)) : s.k === 'racha' ? T.s.racha(s.ahora) : s.k === 'piernas' ? T.s.piernas(s.ahora) : s.k === 'deuda' ? T.s.deuda(h(s.ahora), h(n), s.debe ? h(s.debe) : '') : s.k === 'suave' ? T.s.suave(ent(s.ahora), ent(n), !!s.acum) : s.k === 'fresc' ? T.s.fresc(conSigno(s.ahora), s.mal ? 'muy' : frescor(s.ahora)) : T.s.carga(ent(s.ahora), ent(n), Math.round((s.ahora / n - 1) * 100)); };

export type Cargas = ReturnType<typeof useCargas>;
/** Cambia cada 5 minutos y al volver a la pestaña: de noche, el consejo es otro. */
function useReloj() { const [v, setV] = useState(0); useEffect(() => { const f = () => { if (!document.hidden) setV((x) => x + 1); }, h = setInterval(f, 300_000); document.addEventListener('visibilitychange', f); return () => { clearInterval(h); document.removeEventListener('visibilitychange', f); }; }, []); return v; }
function EstaNoche({ n }: { n: Noche }) {
  const H = T.noche, hora = (x: number) => horaLocal(x / 1000); return <div className="para-hoy"><h3>{H.t}</h3><p>{n.quedan === null ? H.cama(hora(n.cama), h(n.necesita)) : H.ya(hora(n.cama), h(n.necesita), h(Math.round(n.quedan / 5) * 5))} {n.evento ? H.evento(hora(n.arriba)) : H.siempre(hora(n.arriba))}</p><p className="ayuda">{H.luz}</p></div>;
}
function ParaHoy({ toca, ss, yo, nivel, hecho }: { toca: Recomienda; ss: Salida[]; yo: Ciclista | null; nivel: Nivel; hecho: number }) {
  const H = T.hoy, ftp = useMemo(() => { const d = deducir([...ss]); return yo?.ftp || d.aparato.ftp || d.ftp; }, [ss, yo]), P = t.pico;
  if (toca.tipo === 'evento') return <div className="para-hoy"><h3>{H.t}</h3><p>{H.evento}</p></div>;
  const ya = hecho >= Math.max(20, toca.carga * 0.8); if (ya) return <div className="para-hoy"><h3>{H.t}</h3><p>{H.ya(ent(hecho))}</p></div>;
  return <div className="para-hoy"><h3>{H.t}</h3><p>{toca.min ? <>{nivel === 'afloja' && `${H.descansa} `}<b>{P.tipo[toca.tipo]}{', '}{H.entre(horasMin(toca.min[0] * 60), horasMin(toca.min[1] * 60))}</b> {P.como[toca.tipo](ftp ? (q) => ent(ftp * q) : null, false, true)}</> : <><b>{P.tipo.descanso}.</b> {P.como.descanso(null, false, true)}</>}</p>{hecho > 0 ? <p className="ayuda">{H.llevas(ent(hecho), ent(toca.carga - hecho))}</p> : toca.esf && <p className="ayuda">{H.esf(km1(toca.esf[0]), km1(toca.esf[1]))}</p>}</div>;
}
/** Cómo salir hoy: el consejo de la portada. */
/** El evento más cercano y con qué frescura se llega, dentro del mismo mensaje. */
export function Consejo({ w, c: { ss, cs, yo }, hoyPlan }: { w: DatosWhoop; c: Cargas; hoyPlan: Hoy | null }) {
  const reloj = useReloj(), ahora = useMemo(() => Date.now(), [cs, w, reloj]), hoy = hoyIso(), ev = useEventoCerca(), dias = useMemo(() => curva(cs, hoy, ev?.fecha), [cs, hoy, ev]), real = dias.filter((d) => !d.previsto), fr = real.length >= 14 ? real[real.length - 1].frescura : null, f = useMemo(() => forma(cs, w, ahora, fr), [cs, w, ahora, fr]), faltan = ev ? diasHasta(ev.fecha) : null, duerme = useMemo(() => deNoche(w, ahora, ev && ev.fecha === diaLocal((ahora + 12 * 36e5) / 1000) ? aUtc(ev.fecha, ev.salida, ev.zona) : null), [w, ahora, ev]), toca = useMemo(() => (f && !duerme ? recomienda({ cs, w, nivel: f.nivel, plan: hoyPlan, faltan, ahora }) : null), [cs, w, f, duerme, hoyPlan, faltan, ahora]); if (!ss || !f) return null;
  const noche = diasOrdenados(w).find((d) => d.s?.fin)?.s?.fin, sal = Math.max(0, ...cs.filter((x) => x.t <= ahora).map((x) => x.t)), dia = (x: number) => new Intl.DateTimeFormat(t.local, { weekday: 'long', day: 'numeric' }).format(x), cierre = ev && dias.length ? dias[dias.length - 1] : null;
  return <section className="bloque consejo hoy-b" data-nivel={f.nivel}><h2>{T.t[f.nivel]}</h2>{!duerme && <p>{T.txt[f.nivel]}</p>}{duerme ? <EstaNoche n={duerme} /> : toca && <ParaHoy {...{ toca, ss, yo, nivel: f.nivel }} hecho={cs.filter((x) => diaLocal(x.t / 1000) === hoy).reduce((q, x) => q + x.v, 0)} />}{cierre?.previsto && <p>{t.curva.evento(new Intl.DateTimeFormat(t.local, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${ev!.fecha}T12:00Z`)), ent(cierre.forma), conSigno(cierre.frescura))} <Link to={`/evento/${ev!.id}`}>{ev!.nombre}</Link></p>}<ul>{[...f.senales].sort((a, b) => Number(b.mal) - Number(a.mal)).map((s) => <li key={s.k} className={s.mal ? 'mal' : ''}><b>{s.mal ? T.ojo : T.bien}</b><span>{texto(s)}{Q[s.k] && <Que k={Q[s.k]!} />}</span></li>)}</ul>{w.estado?.ultima && <p className="ayuda">{T.actual(horaLocal(w.estado.ultima / 1000), diaLocal(w.estado.ultima / 1000) === hoy ? '' : dia(w.estado.ultima), noche ? dia(noche) : '', sal ? dia(sal) : '')}</p>}<p className="ayuda">{T.nota}</p></section>;
}
/** Carga, recuperación y sueño por días, semanas o meses. */
export function Carga({ w, c }: { w: DatosWhoop; c: Cargas }) {
  const { ss, cs, cargar } = c, dias = useMemo(() => diasOrdenados(w), [w]), [ahora] = useState(Date.now), [modo, setModo] = useState<'dia' | 'semana' | 'mes'>('dia'), [sel, setSel] = useState<number | null>(null), des = useMemo(() => diaDespues(cs, w), [cs, w]), fc = useMemo(() => deCarga(cs, ss ?? [], ahora), [cs, ss, ahora]);
  // De la más antigua a la más nueva, para leer el tiempo de izquierda a derecha.
  const l = useMemo(() => periodos(cs, ss ?? [], w, modo === 'mes' ? 'mes' : 'semana', N[modo === 'mes' ? 'mes' : 'semana'], ahora).reverse(), [cs, ss, w, modo, ahora]); if (!ss) return null;
  const hayEst = cs.some((c) => c.estimada && c.t >= l[0].ini), i = sel ?? l.length - 1, act = l[i], fecha = (t0: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, o).format(t0), corta = (x: Semana) => (modo === 'mes' ? fecha(x.ini, { month: 'short' }) : fecha(x.ini, { day: 'numeric', month: 'numeric' })), larga = (x: Semana) => (modo === 'mes' ? fecha(x.ini, { month: 'long', year: 'numeric' }) : T.del(fecha(x.ini, { day: 'numeric', month: 'short' }), fecha(x.fin - 1, { day: 'numeric', month: 'short' }))), curso = (k: number) => k === l.length - 1;
  const series: Serie[] = [{ k: 'carga', n: T.n.carga, v: l.map((x) => x.carga), curso }, { k: 'horas', n: T.n.horas, v: l.map((x) => x.seg / 3600), curso }, { k: 'rec', n: T.n.rec, v: l.map((x) => x.rec) }, { k: 'sueno', n: T.n.sueno, v: l.map((x) => x.sueno), fases: l.map((x) => x.fases) }];
  return <><Garmin alCambiar={cargar} desde={l[0].ini} hasta={ahora + 864e5} breve />
    {(cs.length > 0 || dias.some((d) => d.r?.p !== undefined || d.s?.dur !== undefined)) && <section className="bloque carga-s mes-c"><h2>{T.titulo}</h2>{fc && <p className="frase">{T.frase(h(fc.seg / 60), ent(fc.v), fc.dif)}</p>}{cs.length > 0 && <><p className="ayuda">{T.queEs}{modo !== 'dia' && hayEst && ` ${T.estimada}`}</p>
      <div className="elige" role="group" aria-label={T.agrupa}>{(['dia', 'semana', 'mes'] as const).map((k) => <button key={k} aria-pressed={modo === k} onClick={() => { setModo(k); setSel(null); }}>{T.por[k]}</button>)}</div></>}
      {modo === 'dia' ? <MesDatos l={dias} c={c} /> : <><div className="mc-dia"><b>{larga(act)}</b>{curso(i) && <span>{T.esta}</span>}</div>
      <Paneles titulo={T.titulo} series={series} i={i} onI={setSel} cols={l.map((x) => ({ id: String(x.ini), rot: corta(x), larga: larga(x) }))} />
      <details className="ver-t"><summary>{T.numeros}</summary><div className="rueda"><table className="tabla"><thead><tr><th scope="col">{T.por1[modo]}</th>{T.col.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{[...l].reverse().map((s, k) => <tr key={s.ini}><td>{modo === 'mes' ? larga(s) : corta(s)}{k === 0 && <small> ({T.esta})</small>}</td><td>{ent(s.carga)}</td><td>{horasMin(s.seg)}</td><td>{s.rec === null ? '–' : `${ent(s.rec)} %`}</td><td>{s.sueno === null ? '–' : horasMin(s.sueno * 60)}</td></tr>)}</tbody></table></div></details></>}
      {des && <p className="despues">{T.despues(ent(des.duros), des.nd, ent(des.libres), des.nl)}</p>}</section>}</>;
}
