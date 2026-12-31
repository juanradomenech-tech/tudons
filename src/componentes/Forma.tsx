import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Ciclista } from '@tudons/core';
import { t } from '../i18n/es';
import { alLlegar } from '../lib/cambios';
import { conSigno, diaLocal, ent, horaLocal, horasMin, hoyIso } from '../lib/formato';
import { curva, frescor } from '../lib/forma42';
import { deCarga } from '../lib/frases';
import { cargas, diaDespues, forma, periodos, type Semana, type Senal } from '../lib/forma';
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
const texto = (s: Senal) => { const n = s.normal ?? 0; return s.k === 'rec' ? T.s.rec(ent(s.ahora)) : s.k === 'vfc' ? T.s.vfc(ent(s.ahora), ent(n)) : s.k === 'rep' ? T.s.rep(ent(s.ahora), ent(n)) : s.k === 'sueno' ? T.s.sueno(h(s.ahora), h(n)) : s.k === 'racha' ? T.s.racha(s.ahora) : s.k === 'piernas' ? T.s.piernas(s.ahora) : s.k === 'deuda' ? T.s.deuda(h(s.ahora), h(n), s.debe ? h(s.debe) : '') : s.k === 'suave' ? T.s.suave(ent(s.ahora), ent(n), !!s.acum) : s.k === 'fresc' ? T.s.fresc(conSigno(s.ahora), s.mal ? 'muy' : frescor(s.ahora)) : T.s.carga(ent(s.ahora), ent(n), Math.round((s.ahora / n - 1) * 100)); };

export type Cargas = ReturnType<typeof useCargas>;
/** Cómo salir hoy: el consejo de la portada. */
/** El evento más cercano y con qué frescura se llega, dentro del mismo mensaje. */
export function Consejo({ w, c: { ss, cs } }: { w: DatosWhoop; c: Cargas }) {
  const ahora = useMemo(() => Date.now(), [cs, w]), hoy = hoyIso(), ev = useEventoCerca(), dias = useMemo(() => curva(cs, hoy, ev?.fecha), [cs, hoy, ev]), real = dias.filter((d) => !d.previsto), fr = real.length >= 14 ? real[real.length - 1].frescura : null, f = useMemo(() => forma(cs, w, ahora, fr), [cs, w, ahora, fr]); if (!ss || !f) return null;
  const noche = diasOrdenados(w).find((d) => d.s?.fin)?.s?.fin, sal = Math.max(0, ...cs.filter((x) => x.t <= ahora).map((x) => x.t)), dia = (x: number) => new Intl.DateTimeFormat(t.local, { weekday: 'long', day: 'numeric' }).format(x), cierre = ev && dias.length ? dias[dias.length - 1] : null;
  return <section className="bloque consejo hoy-b" data-nivel={f.nivel}><h2>{T.t[f.nivel]}</h2><p>{T.txt[f.nivel]}</p>{cierre?.previsto && <p>{t.curva.evento(new Intl.DateTimeFormat(t.local, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${ev!.fecha}T12:00Z`)), ent(cierre.forma), conSigno(cierre.frescura))} <Link to={`/evento/${ev!.id}`}>{ev!.nombre}</Link></p>}<ul>{[...f.senales].sort((a, b) => Number(b.mal) - Number(a.mal)).map((s) => <li key={s.k} className={s.mal ? 'mal' : ''}><b>{s.mal ? T.ojo : T.bien}</b><span>{texto(s)}{Q[s.k] && <Que k={Q[s.k]!} />}</span></li>)}</ul>{w.estado?.ultima && <p className="ayuda">{T.actual(horaLocal(w.estado.ultima / 1000), diaLocal(w.estado.ultima / 1000) === hoy ? '' : dia(w.estado.ultima), noche ? dia(noche) : '', sal ? dia(sal) : '')}</p>}<p className="ayuda">{T.nota}</p></section>;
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
