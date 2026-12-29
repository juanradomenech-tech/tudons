import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { horaDePaso } from '@tudons/core';
import { t } from '../i18n/es';
import type { Evento } from '../lib/eventos';
import { ent, horasMin, km1, pct } from '../lib/formato';
import { aprender, planRitmo, sostenido, type Ajuste } from '../lib/ritmo';
import { deducir } from '../lib/salidas';
import { usePeso } from './Comida';
import { Dato } from './Dato';
import { Duda } from './Duda';
import { useCargas } from './Forma';
const T = t.ritmo, a5 = (x: number) => Math.round(x / 5) * 5, entre = (w: number) => `${a5(w * 0.97)}–${Math.max(a5(w * 0.97) + 5, a5(w * 1.03))}`;
let hecho: { k: string; a: Promise<Ajuste> } | null = null;
/** A cuántos vatios ir en llano y en cada puerto, y si el tiempo objetivo es posible. */
export function Ritmo({ ev, onKm, onObjetivo }: { ev: Evento; onKm: (km: number) => void; onObjetivo: (min: number) => void }) {
  const { ss, yo } = useCargas(), kg = usePeso(yo), ref = useMemo(() => (ss ? deducir(ss) : null), [ss]), ftp = yo?.ftp || ref?.aparato.ftp || ref?.ftp || null, [aj, setAj] = useState<Ajuste | null>(null), clave = `tudons-ritmo-${ev.id}`;
  const [grupo, setGrupo] = useState(() => { try { const x = localStorage.getItem(clave); if (x) return x === 'g'; } catch { /* sin almacén */ } return ev.modalidad !== 'entrenamiento'; }), elige = (g: boolean) => { setGrupo(g); try { localStorage.setItem(clave, g ? 'g' : 's'); } catch { /* sin almacén */ } };
  useEffect(() => { if (!ss || !kg) return; let vivo = true; const k = `${ss.length}|${ss[0]?.id}|${kg}`; if (hecho?.k !== k) hecho = { k, a: aprender(ss, kg) }; hecho.a.then((x) => vivo && setAj(x), () => {}); return () => { vivo = false; }; }, [ss, kg]);
  const p = useMemo(() => (aj && ftp && ss ? planRitmo({ r: ev.recorrido, ftp, bici: aj.bici, grupo, propio: sostenido(ss, ftp), objetivoSeg: ev.objetivoMin ? ev.objetivoMin * 60 : null }) : null), [aj, ftp, ss, ev, grupo]);
  if (!ss || !ev.recorrido.ele.length || ev.recorrido.distanciaKm < 5) return null;
  if (!ftp || !kg) return <section className="banda ritmo"><h2>{T.titulo}</h2><p>{T.falta(!ftp, !kg)} <Link to="/perfil">{T.irPerfil}</Link></p></section>;
  if (!p) return <section className="banda ritmo"><h2>{T.titulo}</h2><p role="status">{T.calcula}</p></section>;
  const o = p.objetivo, dif = o ? o.pide - o.aguanta : 0, nivel = !o ? null : dif > 0.05 ? 'no' : dif > 0.01 ? 'duro' : dif > -0.05 ? 'justo' : 'sobra', x = o && nivel !== 'no' ? o : p.posible, prop = Math.ceil(p.posible.ruta.seg / 300) * 5, obj = ev.objetivoMin ? horasMin(ev.objetivoMin * 60) : '';
  return <section className="banda ritmo"><h2>{T.titulo}</h2>
    <div className="elige" role="group" aria-label={T.como}>{[true, false].map((g) => <button type="button" key={String(g)} aria-pressed={grupo === g} onClick={() => elige(g)}>{g ? T.grupo : T.solo}</button>)}</div>
    <p className="frase">{o ? T.nivel[nivel!](obj, ent(o.ruta.norm), Math.round(o.pide * 100), Math.round(o.aguanta * 100)) : p.imposible ? T.imposible(obj) : T.sinObjetivo}{x === p.posible && ` ${T.posible(horasMin(prop * 60))}`}</p>
    {x === p.posible && prop !== ev.objetivoMin && <div className="acciones izq"><button type="button" className="b sec" onClick={() => onObjetivo(prop)}>{T.pon(horasMin(prop * 60))}</button></div>}
    <h3>{x === p.posible ? T.planPosible : T.planObjetivo(obj)}</h3>
    <dl className="datos"><Dato n={T.llano} v={ent(a5(x.ruta.llano))} u="W" /><Dato q="norm" n={T.norm(Math.round(x.pide * 100))} v={ent(x.ruta.norm)} u="W" /><Dato n={T.tiempo} v={horasMin(x.ruta.seg)} u="h" /><Dato n={T.vel} v={km1(ev.recorrido.distanciaKm / (x.ruta.seg / 3600))} u="km/h" /></dl>
    {x.puertos.length > 0 && <ol className="ri-p">{x.puertos.map((q, i) => <li key={q.puerto.iniKm}><button type="button" onClick={() => onKm(q.puerto.iniKm)}><span className="r-txt"><b>{T.tramo(km1(q.puerto.iniKm), km1(q.puerto.finKm))}</b><small>{T.detalle(km1(q.puerto.longitudKm), pct(q.puerto.pendienteMedia), ent(q.seg / 60))}</small>{i === 0 && x.puertos.length > 1 && <small>{T.primero}</small>}</span><span className="ri-w"><b>{entre(q.w)}<small>W</small></b><small>{T.arriba(horaDePaso(ev.salida, q.fin).hora)}</small></span></button></li>)}</ol>}
    <ul className="frases"><li>{T.regla(a5(Math.min(x.ruta.llano * 1.2, ftp * 1.05)))}</li><li>{T.baja}</li></ul>
    <p className="ayuda">{aj!.error === null ? T.sinAjuste(aj!.n) : T.ajuste(aj!.n, Math.max(1, Math.round(aj!.error * 100)))} {T.nota(ftp)}{grupo && <Duda de={T.grupo}>{T.queGrupo}</Duda>}</p></section>;
}
