import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { t } from '../i18n/es';
import type { Evento } from '../lib/eventos';
import { curva, frescor } from '../lib/forma42';
import { conSigno, diasHasta, duracion, hoyIso, km1 } from '../lib/formato';
import { sinVatios } from '../lib/frases';
import { HAY_NUBE } from '../lib/nube';
import { parecidas, reto, subidas } from '../lib/previo';
import { useCargas } from './Forma';
import { PonPico } from './PicoForma';
const T = t.previo;
/** Comentarios sobre un evento que viene, sacados de las salidas de esta persona. Sin datos suficientes, cada uno se calla. */
export function Previo({ ev }: { ev: Evento }) {
  const c = useCargas(), { ss, cs } = c, ir = useNavigate(), hoy = hoyIso(), faltan = diasHasta(ev.fecha);
  const l = useMemo(() => {
    if (!ss) return []; const ahora = Date.now(), r: { k: string; b: string; tx: string }[] = [], obj = ev.objetivoMin ? ev.objetivoMin * 60 : null, m = parecidas(ev, ss, ahora), d = (s: number) => duracion(s);
    if (m) r.push({ k: 'obj', b: obj ? T.objetivo : T.referencia, tx: `${T.parecidas(m.n, d(m.media), d(m.mejor))} ${obj ? T.reto[reto(obj, m)](d(obj)) : T.pon}` }); else if (!obj) r.push({ k: 'obj', b: T.objetivo, tx: T.sinObjetivo });
    for (const s of subidas(ev, ss, ahora)) { const dif = s.plan === null ? 0 : s.plan - s.media; r.push({ k: `s${s.iniKm}`, b: T.subida(km1(s.iniKm), km1(s.finKm)), tx: `${T.sueles(s.n, d(s.media), d(s.mejor))}${s.plan === null ? '' : ` ${T.plan(d(s.plan))}${Math.abs(dif) >= 90 ? ` ${T.desfase(d(Math.abs(dif)), dif > 0)}` : ''}`}` }); }
    if (faltan <= 60) { const c = curva(cs, hoy, ev.fecha), z = c[c.length - 1]; if (c.filter((x) => !x.previsto).length >= 14 && z.dia === ev.fecha) { const f = frescor(z.frescura); r.push({ k: 'fre', b: T.frescura(conSigno(z.frescura)), tx: `${T.llegas[f]}${f === 'cargado' || f === 'muy' ? ` ${faltan > 2 ? T.descansa : T.calienta}` : ''}` }); } }
    const w = sinVatios(ss); if (w && faltan <= 3) r.push({ k: 'vat', b: T.vatios, tx: t.avisos.vatios(w.n) }); return r;
  }, [ss, cs, ev, hoy, faltan]);
  const todo = [...l, ...(HAY_NUBE && !ev.nube && faltan <= 7 ? [{ k: 'dir', b: T.directo, tx: T.directoTx }] : [])];
  return !ss || (!todo.length && diasHasta(ev.fecha) < 3) ? null : <section className="banda previo"><h2>{T.titulo}</h2><ul>{todo.map((x) => <li key={x.k}><b>{x.b}</b><span>{x.tx}</span></li>)}</ul><PonPico ev={ev} c={c} onListo={() => ir('/')} />{l.length > 0 && <p className="ayuda">{T.nota}</p>}</section>;
}
