import { useEffect, useMemo, useState } from 'react';
import type { Ciclista } from '@tudons/core';
import { t } from '../i18n/es';
import { alLlegar } from '../lib/cambios';
import { diaLocal, ent, horasMin } from '../lib/formato';
import { cargas, diaDespues, forma, semanas, type Senal } from '../lib/forma';
import { deducir, leerCiclista, leerSalidas, type Salida } from '../lib/salidas';
import type { DatosWhoop } from '../lib/whoop';
import { Garmin } from './Garmin';
const T = t.forma, N = 8, h = (min: number) => `${horasMin(min * 60)} h`;
/** Las salidas de este dispositivo y el FTP con el que se calcula su carga. */
function useCargas() {
  const [v, setV] = useState<{ ss: Salida[]; yo: Ciclista } | null>(null), cargar = () => { Promise.all([leerSalidas(), leerCiclista()]).then(([ss, yo]) => setV({ ss: ss.filter((s) => !s.ejemplo), yo }), () => {}); };
  useEffect(() => { cargar(); return alLlegar(cargar); }, []);
  const cs = useMemo(() => { if (!v) return []; const d = deducir(v.ss); return cargas(v.ss, v.yo.ftp || d.aparato.ftp || d.ftp); }, [v]); return { ss: v?.ss ?? null, cs, cargar };
}
const texto = (s: Senal) => { const n = s.normal ?? 0; return s.k === 'rec' ? T.s.rec(ent(s.ahora)) : s.k === 'vfc' ? T.s.vfc(ent(s.ahora), ent(n)) : s.k === 'rep' ? T.s.rep(ent(s.ahora), ent(n)) : s.k === 'sueno' ? T.s.sueno(h(s.ahora), h(n)) : T.s.carga(ent(s.ahora), ent(n), Math.round((s.ahora / n - 1) * 100)); };

export function Forma({ w }: { w: DatosWhoop }) {
  const { ss, cs, cargar } = useCargas(), [ahora] = useState(Date.now), f = useMemo(() => forma(cs, w, ahora), [cs, w, ahora]), sem = useMemo(() => semanas(cs, ss ?? [], w, N, ahora), [cs, ss, w, ahora]), des = useMemo(() => diaDespues(cs, w), [cs, w]);
  if (!ss) return null; const tope = Math.max(1, ...sem.map((s) => s.carga)), hayEst = cs.some((c) => c.estimada && c.t >= sem[sem.length - 1].ini);
  return <><Garmin alCambiar={cargar} desde={sem[sem.length - 1].ini} hasta={ahora + 864e5} breve />
    {f && <section className="bloque consejo" data-nivel={f.nivel}><h2>{T.t[f.nivel]}</h2><p>{T.txt[f.nivel]}</p><ul>{[...f.senales].sort((a, b) => Number(b.mal) - Number(a.mal)).map((s) => <li key={s.k} className={s.mal ? 'mal' : ''}><b>{s.mal ? T.ojo : T.bien}</b><span>{texto(s)}</span></li>)}</ul><p className="ayuda">{T.nota}</p></section>}
    {cs.length > 0 && <section className="bloque semanas"><h2>{T.semanas}</h2><p className="ayuda">{T.queEs}{hayEst && ` ${T.estimada}`}</p>
      <ol>{[...sem].reverse().map((s) => { const [, m, d] = diaLocal(s.ini / 1000).split('-'), x = `${Number(d)}/${Number(m)}`; return <li key={s.ini}><div role="img" aria-label={T.barra(x, ent(s.carga))}><b>{s.carga ? ent(s.carga) : ''}</b><span style={{ ['--v' as string]: `${(s.carga / tope) * 100}%` }} /><small>{x}</small></div></li>; })}</ol>
      <div className="rueda"><table className="tabla"><thead><tr>{T.col.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead><tbody>{sem.map((s, i) => { const [, m, d] = diaLocal(s.ini / 1000).split('-'); return <tr key={s.ini}><td>{Number(d)}/{Number(m)}{i === 0 && <small> {T.esta}</small>}</td><td>{ent(s.carga)}</td><td>{horasMin(s.seg)}</td><td>{s.rec === null ? '–' : `${ent(s.rec)} %`}</td><td>{s.sueno === null ? '–' : horasMin(s.sueno * 60)}</td></tr>; })}</tbody></table></div>
      {des && <p className="despues">{T.despues(ent(des.duros), des.nd, ent(des.libres), des.nl)}</p>}</section>}</>;
}
