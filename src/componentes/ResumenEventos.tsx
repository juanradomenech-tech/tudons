import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { alLlegar } from '../lib/cambios';
import { cuentaDesde, type Evento } from '../lib/eventos';
import { crono, ent, fechaCorta, horasMin, km1 } from '../lib/formato';
import { buscar, type Hecho } from '../lib/realizado';
import { Dato } from './Dato';
const T = t.resumenEv, reales = (l: Evento[]) => (l.some((e) => !e.ejemplo) ? l.filter((e) => !e.ejemplo) : l), suma = <X,>(l: X[], f: (x: X) => number) => l.reduce((a, x) => a + f(x), 0);
/** Lo que queda y lo que ya se ha hecho. Lo hecho sale de las salidas, no del recorrido previsto. */
export function ResumenEventos({ proximos, realizados }: { proximos: Evento[]; realizados: Evento[] }) {
  const [hs, setHs] = useState<{ e: Evento; h: Hecho }[] | null>(null), hay = reales([...proximos, ...realizados]), pr = proximos.filter((e) => hay.includes(e)), re = realizados.filter((e) => hay.includes(e)), ids = re.map((e) => `${e.id}${e.mod ?? ''}`).join();
  useEffect(() => { let vivo = true; const f = async () => { const l: { e: Evento; h: Hecho }[] = []; for (const e of re) { const h = await buscar(e).catch(() => null); if (!vivo) return; if (h) l.push({ e, h }); } setHs(l); }; f(); const baja = alLlegar(f); return () => { vivo = false; baja(); }; }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  const conSub = pr.filter((e) => e.recorrido.desnivelPos !== null), conObj = pr.filter((e) => e.objetivoMin), l = hs ?? [], km = suma(l, (x) => x.h.x.hastaKm), seg = suma(l, (x) => x.h.x.marcha), sub = l.filter((x) => x.h.x.llego !== null && x.e.recorrido.desnivelPos !== null);
  const con = l.flatMap(({ e, h }) => (h.x.llego !== null && h.x.dif !== null ? [{ e, d: h.x.dif, t: cuentaDesde(e) === 'oficial' ? h.x.total : h.x.marcha }] : [])), bien = con.filter((x) => x.d < 15).length;
  if (!pr.length && !l.length) return null;
  return <section className="resumen res-ev" aria-label={T.titulo}><div className="res-dos">
    {pr.length > 0 && <div><h2>{T.porHacer}</h2><p className="ayuda">{T.eventos(pr.length)}</p><dl className="datos"><Dato n={T.km} v={km1(suma(pr, (e) => e.recorrido.distanciaKm))} u="km" />{conSub.length > 0 && <Dato n={T.subida} v={ent(suma(conSub, (e) => e.recorrido.desnivelPos!))} u="m" />}{conObj.length > 0 && <Dato n={conObj.length === pr.length ? T.objetivos : T.objetivosDe(conObj.length)} v={horasMin(suma(conObj, (e) => e.objetivoMin! * 60))} u="h" />}{pr.length > 1 && <Dato n={T.larga} v={km1(Math.max(...pr.map((e) => e.recorrido.distanciaKm)))} u="km" />}</dl></div>}
    {l.length > 0 && <div><h2>{T.hecho}</h2><p className="ayuda">{T.eventos(l.length)}{l.length < re.length && ` ${T.sinSalida(re.length - l.length)}`}</p><dl className="datos"><Dato n={T.km} v={km1(km)} u="km" />{sub.length > 0 && <Dato n={T.subida} v={ent(suma(sub, (x) => x.e.recorrido.desnivelPos!))} u="m" />}<Dato n={T.marcha} v={horasMin(seg)} u="h" />{seg > 0 && <Dato n={T.vel} v={km1(km / (seg / 3600))} u="km/h" />}</dl></div>}</div>
    {con.length > 0 && <><h3>{T.frente(bien, con.length)}</h3><table className="tabla sueltos"><tbody>{con.slice(0, 5).map(({ e, d, t: s }) => <tr key={e.id}><td><Link to={`/evento/${e.id}`}>{e.nombre}</Link><small>{T.hizo(fechaCorta(e.fecha), crono(s))}</small></td><td className={d < 15 ? 'va-bien' : 'va-mal'}>{Math.abs(d) < 15 ? T.clavado : T.dif(crono(Math.abs(d)), d > 0)}</td></tr>)}</tbody></table></>}
  </section>;
}
