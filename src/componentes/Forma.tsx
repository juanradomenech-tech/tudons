import { useEffect, useMemo, useState } from 'react';
import type { Ciclista } from '@tudons/core';
import { t } from '../i18n/es';
import { alLlegar } from '../lib/cambios';
import { ent, horasMin } from '../lib/formato';
import { cargas, diaDespues, forma, periodos, type Semana, type Senal } from '../lib/forma';
import { deducir, leerCiclista, leerSalidas, type Salida } from '../lib/salidas';
import { diasOrdenados, type DatosWhoop } from '../lib/whoop';
import { Garmin } from './Garmin';
import { MesDatos } from './MesDatos';
import { Paneles, type Serie } from './Paneles';
const T = t.forma, N = { semana: 8, mes: 12 }, h = (min: number) => `${horasMin(min * 60)} h`;
/** Las salidas de este dispositivo y el FTP con el que se calcula su carga. */
export function useCargas() {
  const [v, setV] = useState<{ ss: Salida[]; yo: Ciclista } | null>(null), cargar = () => { Promise.all([leerSalidas(), leerCiclista()]).then(([ss, yo]) => setV({ ss: ss.filter((s) => !s.ejemplo), yo }), () => {}); };
  useEffect(() => { cargar(); return alLlegar(cargar); }, []);
  const cs = useMemo(() => { if (!v) return []; const d = deducir(v.ss); return cargas(v.ss, v.yo.ftp || d.aparato.ftp || d.ftp); }, [v]); return { ss: v?.ss ?? null, yo: v?.yo ?? null, cs, cargar };
}
const texto = (s: Senal) => { const n = s.normal ?? 0; return s.k === 'rec' ? T.s.rec(ent(s.ahora)) : s.k === 'vfc' ? T.s.vfc(ent(s.ahora), ent(n)) : s.k === 'rep' ? T.s.rep(ent(s.ahora), ent(n)) : s.k === 'sueno' ? T.s.sueno(h(s.ahora), h(n)) : T.s.carga(ent(s.ahora), ent(n), Math.round((s.ahora / n - 1) * 100)); };

export type Cargas = ReturnType<typeof useCargas>;
/** Cómo salir hoy: el consejo de la portada. */
export function Consejo({ w, c: { ss, cs } }: { w: DatosWhoop; c: Cargas }) {
  const [ahora] = useState(Date.now), f = useMemo(() => forma(cs, w, ahora), [cs, w, ahora]); if (!ss || !f) return null;
  return <section className="bloque consejo" data-nivel={f.nivel}><h2>{T.t[f.nivel]}</h2><p>{T.txt[f.nivel]}</p><ul>{[...f.senales].sort((a, b) => Number(b.mal) - Number(a.mal)).map((s) => <li key={s.k} className={s.mal ? 'mal' : ''}><b>{s.mal ? T.ojo : T.bien}</b><span>{texto(s)}</span></li>)}</ul><p className="ayuda">{T.nota}</p></section>;
}
/** Carga, recuperación y sueño por días, semanas o meses. */
export function Carga({ w, c }: { w: DatosWhoop; c: Cargas }) {
  const { ss, cs, cargar } = c, dias = useMemo(() => diasOrdenados(w), [w]), [ahora] = useState(Date.now), [modo, setModo] = useState<'dia' | 'semana' | 'mes'>('dia'), [sel, setSel] = useState<number | null>(null), des = useMemo(() => diaDespues(cs, w), [cs, w]);
  // De la más antigua a la más nueva, para leer el tiempo de izquierda a derecha.
  const l = useMemo(() => periodos(cs, ss ?? [], w, modo === 'mes' ? 'mes' : 'semana', N[modo === 'mes' ? 'mes' : 'semana'], ahora).reverse(), [cs, ss, w, modo, ahora]); if (!ss) return null;
  const hayEst = cs.some((c) => c.estimada && c.t >= l[0].ini), i = sel ?? l.length - 1, act = l[i], fecha = (t0: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, o).format(t0), corta = (x: Semana) => (modo === 'mes' ? fecha(x.ini, { month: 'short' }) : fecha(x.ini, { day: 'numeric', month: 'numeric' })), larga = (x: Semana) => (modo === 'mes' ? fecha(x.ini, { month: 'long', year: 'numeric' }) : T.del(fecha(x.ini, { day: 'numeric', month: 'short' }), fecha(x.fin - 1, { day: 'numeric', month: 'short' }))), curso = (k: number) => k === l.length - 1;
  const series: Serie[] = [{ k: 'carga', n: T.n.carga, v: l.map((x) => x.carga), curso }, { k: 'horas', n: T.n.horas, v: l.map((x) => x.seg / 3600), curso }, { k: 'rec', n: T.n.rec, v: l.map((x) => x.rec) }, { k: 'sueno', n: T.n.sueno, v: l.map((x) => x.sueno), fases: l.map((x) => x.fases) }];
  return <><Garmin alCambiar={cargar} desde={l[0].ini} hasta={ahora + 864e5} breve />
    {(cs.length > 0 || dias.some((d) => d.r?.p !== undefined || d.s?.dur !== undefined)) && <section className="bloque carga-s mes-c"><h2>{T.titulo}</h2>{cs.length > 0 && <><p className="ayuda">{T.queEs}{modo !== 'dia' && hayEst && ` ${T.estimada}`}</p>
      <div className="elige" role="group" aria-label={T.agrupa}>{(['dia', 'semana', 'mes'] as const).map((k) => <button key={k} aria-pressed={modo === k} onClick={() => { setModo(k); setSel(null); }}>{T.por[k]}</button>)}</div></>}
      {modo === 'dia' ? <MesDatos l={dias} c={c} /> : <><div className="mc-dia"><b>{larga(act)}</b>{curso(i) && <span>{T.esta}</span>}</div>
      <Paneles titulo={T.titulo} series={series} i={i} onI={setSel} cols={l.map((x) => ({ id: String(x.ini), rot: corta(x), larga: larga(x) }))} />
      <details className="ver-t"><summary>{T.numeros}</summary><div className="rueda"><table className="tabla"><thead><tr><th scope="col">{T.por1[modo]}</th>{T.col.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{[...l].reverse().map((s, k) => <tr key={s.ini}><td>{modo === 'mes' ? larga(s) : corta(s)}{k === 0 && <small> ({T.esta})</small>}</td><td>{ent(s.carga)}</td><td>{horasMin(s.seg)}</td><td>{s.rec === null ? '–' : `${ent(s.rec)} %`}</td><td>{s.sueno === null ? '–' : horasMin(s.sueno * 60)}</td></tr>)}</tbody></table></div></details></>}
      {des && <p className="despues">{T.despues(ent(des.duros), des.nd, ent(des.libres), des.nl)}</p>}</section>}</>;
}
