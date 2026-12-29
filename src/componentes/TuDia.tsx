import { useMemo, type ReactNode } from 'react';
import { t } from '../i18n/es';
import { conSigno, diaLocal, ent, horasMin, hoyIso } from '../lib/formato';
import { cuerpoDias, frescor } from '../lib/forma42';
import { cargaDia } from '../lib/pico';
import { diasOrdenados, mediaDe, type DatosWhoop } from '../lib/whoop';
import { usePulsoNoche } from '../lib/salud';
import { Que } from './Duda';
import type { Cargas } from './Forma';
import { PulsoNoche } from './PulsoNoche';
import { PulsoReposo } from './PulsoReposo';
import type { usePlan } from './PicoForma';
const T = t.tuDia, R = 50, LARGO = Math.PI * R, h = (m: number) => horasMin(m * 60);
interface Arco { k: 'carga' | 'sueno' | 'rec' | 'forma'; n: string; v: string; u?: string; de: string; f: number; /** Lo habitual, para marcarlo en el arco. */ raya?: number; mas: (string | [texto: string, que: string])[]; /** Se explica con un «?». */ q?: string }
const punto = (f: number, r: number) => { const a = Math.PI * (1 - Math.max(0, Math.min(1, f))); return `${(60 + r * Math.cos(a)).toFixed(1)} ${(60 - r * Math.sin(a)).toFixed(1)}`; };
/** Hoy de un vistazo: carga, sueño, recuperación y forma, con lo que explica cada cifra. Son medios arcos sueltos, distintos a propósito de los anillos de Apple, que solo pueden llevar sus datos. */
export function TuDia({ c: { cs, ss }, w, p, children }: { children?: ReactNode; c: Cargas; w?: DatosWhoop | null; p: ReturnType<typeof usePlan> }) {
  const ns = useMemo(() => (w ? diasOrdenados(w).find((x) => x.s?.dur !== undefined)?.s : undefined), [w]), pn = usePulsoNoche(ns?.ini, ns?.fin && diaLocal(ns.fin / 1000) === hoyIso() ? ns.fin : undefined);
  const hoy = hoyIso(), { plan, hoyPlan, pico } = p, l = useMemo((): Arco[] => {
    const r: Arco[] = [], D = 864e5, ahora = Date.now(), hecha = cargaDia(cs).get(hoy) ?? 0, ult = cs.filter((x) => x.t > ahora - 42 * D), media = ult.length ? ult.reduce((a, x) => a + x.v, 0) / ult.length : 0, meta = hoyPlan ? hoyPlan.carga : media, suma = (a: number, b: number) => cs.filter((x) => x.t > ahora - a * D && x.t <= ahora - b * D).reduce((q, x) => q + x.v, 0), semana = suma(7, 0), suele = suma(35, 7) / 4;
    if (cs.length && (hoyPlan || media)) r.push({ k: 'carga', q: 'carga', n: T.carga, v: ent(hecha), de: hoyPlan ? (meta > 0 ? T.previstos(ent(meta)) : T.descanso) : T.usual(ent(media)), f: meta > 0 ? hecha / meta : hecha > 0 ? 1 : 0, mas: [...(hoyPlan && meta > 0 ? [T.toca(t.pico.tipo[hoyPlan.tipo], h(hoyPlan.min))] : []), ...(suele > 0 ? [T.semana(ent(semana), ent(suele))] : [])] });
    const d = w ? diasOrdenados(w) : [], i = d.findIndex((x) => x.s?.dur !== undefined || x.r?.p !== undefined), x = d[i]; if (x && diaLocal((x.s?.fin ?? x.c!.ini!) / 1000) === hoy) {
      const ant = d.slice(i + 1, i + 31), ms = mediaDe(ant, (q) => q.s?.dur), mr = mediaDe(ant, (q) => q.r?.p), rep = mediaDe(ant, (q) => q.r?.rep), vfc = mediaDe(ant, (q) => q.r?.vfc), nec = x.s?.nec || ms;
      if (x.s?.dur !== undefined && nec) r.push({ k: 'sueno', n: T.sueno, v: h(x.s.dur), u: 'h', de: x.s.nec ? T.necesitas(h(x.s.nec)) : T.sueles(`${h(ms!)} h`), f: x.s.dur / nec, raya: x.s.nec && ms ? ms / nec : undefined, mas: [...(x.s.nec && ms ? [T.sueles1(`${h(ms)} h`)] : []), ...(x.s.prof !== undefined && x.s.rem !== undefined ? [T.fases(h(x.s.prof), h(x.s.rem))] : [])] });
      if (x.r?.p !== undefined) r.push({ k: 'rec', q: 'rec', n: T.rec, v: ent(x.r.p), u: '%', de: mr === null ? '' : T.sueles(`${ent(mr)} %`), f: x.r.p / 100, raya: mr === null ? undefined : mr / 100, mas: [...(x.r.rep ? [[T.rep(ent(x.r.rep), rep === null ? '' : ent(rep)), 'rep'] as [string, string]] : []), ...(x.r.vfc ? [[T.vfc(ent(x.r.vfc), vfc === null ? '' : ent(vfc)), 'vfc'] as [string, string]] : [])] });
    }
    const cuerpo = cuerpoDias(w).get(hoy); if (plan?.mejor && plan.mejor.v > 0 && pico) { const pc = (v: number) => Math.round((v / plan.mejor!.v) * 100), f = plan.dias[0].forma - plan.dias[0].fatiga; r.push({ k: 'forma', q: 'punta', n: T.forma, v: ent(pc(plan.hoy)), u: '%', de: T.mejor, f: plan.hoy / plan.mejor.v, mas: [T.llegas(ent(pc(plan.llega.punta)), new Intl.DateTimeFormat(t.local, { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${pico.fecha}T12:00Z`))), [T.fresc(conSigno(f), t.curva.n[frescor(f)]), 'frescura'], ...(cuerpo ? [t.curva.corto[cuerpo.como]] : [])] }); }
    return r; }, [cs, w, hoyPlan, plan, pico, hoy]);
  if (!ss || (!l.length && !children)) return null;
  return <section className="bloque tu-dia"><h2>{T.titulo}</h2><ul data-n={l.length}>{l.map((a) => <li key={a.k} data-k={a.k}><svg viewBox="0 0 120 66" aria-hidden="true"><path d={`M10 60A${R} ${R} 0 0 1 110 60`} className="td-f" />{a.f > 0.01 && <path d={`M10 60A${R} ${R} 0 0 1 110 60`} className="td-v" strokeDasharray={`${Math.min(1, a.f) * LARGO} ${LARGO + 20}`} />}{a.raya !== undefined && <path d={`M${punto(a.raya, 42)}L${punto(a.raya, 58)}`} className="td-r" />}</svg><b>{a.v}{a.u && <small>{a.u}</small>}</b><span>{a.n}{a.q && <Que k={a.q} />}</span><small>{a.de}</small>{a.mas.length > 0 && <div className="td-m">{a.mas.map((x) => (typeof x === 'string' ? <p key={x}>{x}</p> : <p key={x[1]}>{x[0]}<Que k={x[1]} /></p>))}</div>}</li>)}</ul>{l.some((a) => a.raya !== undefined) && <p className="ayuda">{T.raya}</p>}{children}{pn && <PulsoNoche p={pn} />}{w && <PulsoReposo w={w} />}</section>;
}
