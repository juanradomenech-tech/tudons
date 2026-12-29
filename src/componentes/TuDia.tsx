import { useMemo } from 'react';
import { t } from '../i18n/es';
import { diaLocal, ent, horasMin, hoyIso } from '../lib/formato';
import { cargaDia } from '../lib/pico';
import { diasOrdenados, mediaDe, type DatosWhoop } from '../lib/whoop';
import type { Cargas } from './Forma';
import type { PlanHoy } from './PicoForma';
const T = t.tuDia, R = 50, LARGO = Math.PI * R, h = (m: number) => horasMin(m * 60);
interface Arco { k: 'carga' | 'sueno' | 'rec'; n: string; v: string; u?: string; de: string; f: number }
/** Hoy de un vistazo: carga, sueño y recuperación. Son medios arcos sueltos, distintos a propósito de los anillos de Apple, que solo pueden llevar sus datos. */
export function TuDia({ c: { cs, ss }, w, p }: { c: Cargas; w?: DatosWhoop | null; p: PlanHoy | null }) {
  const hoy = hoyIso(), l = useMemo((): Arco[] => {
    const r: Arco[] = [], hecha = cargaDia(cs).get(hoy) ?? 0, ult = cs.filter((x) => x.t > Date.now() - 42 * 864e5), media = ult.length ? ult.reduce((a, x) => a + x.v, 0) / ult.length : 0, meta = p ? p.carga : media;
    if (cs.length && (p || media)) r.push({ k: 'carga', n: T.carga, v: ent(hecha), de: p ? (meta > 0 ? T.previstos(ent(meta)) : T.descanso) : T.usual(ent(media)), f: meta > 0 ? hecha / meta : hecha > 0 ? 1 : 0 });
    const d = w ? diasOrdenados(w) : [], i = d.findIndex((x) => x.s?.dur !== undefined || x.r?.p !== undefined), x = d[i]; if (x && diaLocal((x.s?.fin ?? x.c!.ini!) / 1000) === hoy) {
      const ant = d.slice(i + 1, i + 31), ms = mediaDe(ant, (q) => q.s?.dur), mr = mediaDe(ant, (q) => q.r?.p);
      if (x.s?.dur !== undefined && (x.s.nec || ms)) r.push({ k: 'sueno', n: T.sueno, v: h(x.s.dur), u: 'h', de: x.s.nec ? T.necesitas(h(x.s.nec)) : T.sueles(`${h(ms!)} h`), f: x.s.dur / (x.s.nec || ms!) });
      if (x.r?.p !== undefined) r.push({ k: 'rec', n: T.rec, v: ent(x.r.p), u: '%', de: mr === null ? '' : T.sueles(`${ent(mr)} %`), f: x.r.p / 100 });
    } return r; }, [cs, w, p, hoy]);
  if (!ss || !l.length) return null;
  return <section className="bloque tu-dia"><h2>{T.titulo}</h2><ul>{l.map((a) => <li key={a.k} data-k={a.k}><svg viewBox="0 0 120 66" aria-hidden="true"><path d={`M10 60A${R} ${R} 0 0 1 110 60`} className="td-f" />{a.f > 0.01 && <path d={`M10 60A${R} ${R} 0 0 1 110 60`} className="td-v" strokeDasharray={`${Math.min(1, a.f) * LARGO} ${LARGO + 20}`} />}</svg><b>{a.v}{a.u && <small>{a.u}</small>}</b><span>{a.n}</span><small>{a.de}</small></li>)}</ul></section>;
}
