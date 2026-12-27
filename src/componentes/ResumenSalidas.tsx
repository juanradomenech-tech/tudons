import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { diaLocal, ent, fechaCorta, horasMin, km1 } from '../lib/formato';
import type { Salida } from '../lib/salidas';
import { entrenoDe, useWhoop } from '../lib/whoop';
import { Dato } from './Dato';
const T = t.resumen, hay = (x: number | null | undefined): x is number => typeof x === 'number' && !Number.isNaN(x);
/** Totales, medias y marcas de lo cargado en este dispositivo. Los ejemplos no se mezclan con lo real. */
export function ResumenSalidas({ ss, titulo }: { ss: Salida[]; titulo?: string }) {
  const w = useWhoop(), reales = ss.filter((s) => !s.ejemplo), l = reales.length ? reales : ss; if (!l.length) return null;
  const suma = (q: Salida[], f: (s: Salida) => number) => q.reduce((a, s) => a + f(s), 0), con = l.filter((s) => s.resumen.distanciaKm >= 0.1), sub = con.filter((s) => s.resumen.desnivel !== null);
  // Medias ponderadas por tiempo: una salida larga pesa más que una corta.
  const pond = (q: { v: number; seg: number }[]) => { const tot = q.reduce((a, x) => a + x.seg, 0); return tot ? q.reduce((a, x) => a + x.v * x.seg, 0) / tot : NaN; };
  const vat = l.filter((s) => hay(s.resumen.wMedia)).map((s) => ({ v: s.resumen.wMedia, seg: s.resumen.marcha }));
  const pul = l.flatMap((s) => { const e = hay(s.resumen.fcMedia) ? null : entrenoDe(w, s), v = hay(s.resumen.fcMedia) ? s.resumen.fcMedia : e?.med, max = hay(s.resumen.fcMax) ? s.resumen.fcMax : e?.max; return hay(v) ? [{ s, v, seg: s.resumen.marcha, max: max ?? NaN, wh: !!e }] : []; });
  const km = suma(con, (s) => s.resumen.distanciaKm), subida = suma(sub, (s) => s.resumen.desnivel!), seg = suma(l, (s) => s.resumen.marcha), segKm = suma(con, (s) => s.resumen.marcha);
  const mayor = <X,>(q: X[], f: (x: X) => number) => q.reduce<X | null>((a, x) => (hay(f(x)) && (!a || f(x) > f(a)) ? x : a), null);
  const larga = mayor(con, (s) => s.resumen.distanciaKm), alta = mayor(sub, (s) => s.resumen.desnivel!), rapida = mayor(con.filter((s) => s.resumen.distanciaKm >= 20), (s) => s.resumen.velMedia), w20 = mayor(l, (s) => s.resumen.mejores[1200] ?? NaN), fc = mayor(pul, (x) => x.max);
  const marcas = ([[T.larga, larga, larga && `${km1(larga.resumen.distanciaKm)} km`], [T.alta, alta, alta && `${ent(alta.resumen.desnivel!)} m`], [T.rapida, rapida, rapida && `${km1(rapida.resumen.velMedia)} km/h`], [T.w20, w20, w20 && `${ent(w20.resumen.mejores[1200])} W`], [T.pulsoAlto, fc?.s, fc && `${ent(fc.max)} lpm`]] as [string, Salida | null | undefined, string | null][]).filter((x) => x[1]);
  return <section className="resumen"><h2>{T.salidas(l.length)}</h2><p className="ayuda">{titulo ?? T.desde(fechaCorta(diaLocal(Math.min(...l.map((s) => s.inicio)))))}</p>
    <dl className="datos">{km > 0 && <Dato n={T.distancia} v={ent(km)} u="km" />}{sub.length > 0 && <Dato n={T.desnivel} v={ent(subida)} u="m" />}<Dato n={T.horas} v={horasMin(seg)} u="h" />{segKm > 0 && <Dato n={T.vel} v={km1(km / (segKm / 3600))} u="km/h" />}</dl>
    {l.length > 1 && <h3>{T.porSalida}</h3>}
    {<dl className="datos">{con.length > 0 && <Dato n={T.km} v={km1(km / con.length)} u="km" />}{sub.length > 0 && <Dato n={T.m} v={ent(subida / sub.length)} u="m" />}<Dato n={T.tiempo} v={horasMin(seg / l.length)} u="h" />{vat.length > 0 && <Dato n={T.vatios(ent(vat.length))} v={ent(pond(vat))} u="W" />}{pul.length > 0 && <Dato n={T.pulso(ent(pul.length), pul.some((x) => x.wh))} v={ent(pond(pul))} u="lpm" />}</dl>}
    <h3>{titulo ? T.marcasP : T.marcas}</h3><table className="tabla sueltos"><tbody>{marcas.map(([n, s, v]) => <tr key={n}><td>{n}<Link to={`/salida/${s!.id}`}>{fechaCorta(diaLocal(s!.inicio))}</Link></td><td>{v}</td></tr>)}</tbody></table>
  </section>;
}
