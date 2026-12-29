import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { horaDePaso } from '@tudons/core';
import { t } from '../i18n/es';
import type { Evento } from '../lib/eventos';
import { diaLocal, ent, fechaCorta, horasMin, km1, pct } from '../lib/formato';
import { aprender, edicion, ESFUERZO, ftpCorto, GRUPO, planRitmo, sostenido, type Ajuste, type Esfuerzo } from '../lib/ritmo';
import { deducir } from '../lib/salidas';
import { usePeso } from './Comida';
import { Dato } from './Dato';
import { Duda } from './Duda';
import { useCargas } from './Forma';
const T = t.ritmo, a5 = (x: number) => Math.round(x / 5) * 5, entre = (w: number) => `${a5(w * 0.97)}–${Math.max(a5(w * 0.97) + 5, a5(w * 1.03))}`;
type Modo = Esfuerzo | 'objetivo';
const MODOS = [...(Object.keys(ESFUERZO) as Esfuerzo[]), 'objetivo'] as Modo[];
/** «245», «2:45» o «2.45» son 2 h 45 min. Solo con números, porque el teclado del iPhone no trae los dos puntos. */
const leeHoras = (x: string) => { const m = /^\s*(\d{1,2})[:.,h ]?(\d{2})\s*$/.exec(x); return m && Number(m[2]) < 60 ? Number(m[1]) * 60 + Number(m[2]) : null; };
/** Cambia el objetivo sin salir de aquí. Se guarda al parar de tocar, no en cada toque. */
function CambiaObjetivo({ min, onMin }: { min: number; onMin: (m: number) => void }) {
  const [v, setV] = useState(min), [tx, setTx] = useState<string | null>(null), pide = useRef<{ t: number; m: number } | null>(null), guarda = useRef(onMin); guarda.current = onMin; useEffect(() => { if (!pide.current) setV(min); }, [min]);
  useEffect(() => () => { if (pide.current) { clearTimeout(pide.current.t); guarda.current(pide.current.m); } }, []);
  const pon = (m: number) => { if (m < 5 || m > 1439) return; setV(m); if (pide.current) clearTimeout(pide.current.t); pide.current = { m, t: window.setTimeout(() => { pide.current = null; guarda.current(m); }, 700) }; };
  return <div className="ri-o" role="group" aria-label={T.cambia}><button type="button" aria-label={T.menos5} onClick={() => pon(Math.ceil(v / 5) * 5 - 5)}>−5 min</button><input type="text" inputMode="numeric" maxLength={5} aria-label={T.horas} value={tx ?? horasMin(v * 60)} onFocus={(e) => { setTx(horasMin(v * 60)); const x = e.target; requestAnimationFrame(() => x.select()); }} onChange={(e) => setTx(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} onBlur={() => { const m = leeHoras(tx ?? ''); setTx(null); if (m !== null && m !== v) pon(m); }} /><button type="button" aria-label={T.mas5} onClick={() => pon(Math.floor(v / 5) * 5 + 5)}>+5 min</button></div>;
}
let hecho: { k: string; a: Promise<Ajuste> } | null = null;
/** A cuántos vatios ir en llano y en cada puerto, y si el tiempo objetivo es posible. */
export function Ritmo({ ev, onKm, onObjetivo }: { ev: Evento; onKm: (km: number) => void; onObjetivo: (min: number) => void }) {
  const { ss, yo } = useCargas(), kg = usePeso(yo), ref = useMemo(() => (ss ? deducir(ss) : null), [ss]), ftp = yo?.ftp || ref?.aparato.ftp || ref?.ftp || null, [aj, setAj] = useState<Ajuste | null>(null), clave = `tudons-ritmo-${ev.id}`;
  const [grupo, setGrupo] = useState(() => { try { const x = localStorage.getItem(clave); if (x) return x === 'g'; } catch { /* sin almacén */ } return ev.modalidad !== 'entrenamiento'; }), elige = (g: boolean) => { setGrupo(g); try { localStorage.setItem(clave, g ? 'g' : 's'); } catch { /* sin almacén */ } };
  // Con tiempo objetivo se empieza por él; sin él, a ritmo medio.
  const cl = `tudons-esfuerzo-${ev.id}`, [modoG, setModo] = useState<Modo | null>(() => { try { const x = localStorage.getItem(cl) as Modo | null; return x && MODOS.includes(x) ? x : null; } catch { return null; } }), modo: Modo = modoG === 'objetivo' && !ev.objetivoMin ? 'medio' : modoG ?? (ev.objetivoMin ? 'objetivo' : 'medio'), pon = (m: Modo) => { setModo(m); try { localStorage.setItem(cl, m); } catch { /* sin almacén */ } };
  useEffect(() => { if (!ss || !kg) return; let vivo = true; const k = `${ss.length}|${ss[0]?.id}|${kg}`; if (hecho?.k !== k) hecho = { k, a: aprender(ss, kg) }; hecho.a.then((x) => vivo && setAj(x), () => {}); return () => { vivo = false; }; }, [ss, kg]);
  const ed = useMemo(() => (aj && ss ? edicion(ev, ss, aj.bici) : null), [aj, ss, ev]), corto = useMemo(() => (ss && ftp ? ftpCorto(ss, ftp) : null), [ss, ftp]), deEd = !!ed?.aire && !!aj && ed.aire < aj.bici.aire * 0.9;
  const p = useMemo(() => (aj && ftp && ss ? planRitmo({ r: ev.recorrido, ftp, bici: { ...aj.bici, aire: grupo ? (deEd ? ed!.aire! : aj.bici.aire * GRUPO) : aj.bici.aire }, hechos: sostenido(ss), objetivoSeg: ev.objetivoMin ? ev.objetivoMin * 60 : null }) : null), [aj, ftp, ss, ev, grupo, ed, deEd]);
  const es = useMemo(() => (p && modo !== 'objetivo' ? p.a(modo) : null), [p, modo]);
  if (!ss || !ev.recorrido.ele.length || ev.recorrido.distanciaKm < 5) return null;
  if (!ftp || !kg) return <section className="banda ritmo"><h2>{T.titulo}</h2><p>{T.falta(!ftp, !kg)} <Link to="/perfil">{T.irPerfil}</Link></p></section>;
  if (!p) return <section className="banda ritmo"><h2>{T.titulo}</h2><p role="status">{T.calcula}</p></section>;
  const o = p.objetivo, de = o?.aguanta.de, dif = o ? o.ruta.media / o.aguanta.w : 0, nivel = !o ? null : dif > 1.07 ? 'no' : dif > 1.03 ? 'duro' : dif > 1.008 && de ? 'poco' : dif > 0.93 ? 'justo' : 'sobra', dia = (s: number) => fechaCorta(diaLocal(s)), x = es ?? (o && nivel !== 'no' ? o : p.posible), prop = Math.ceil(x.ruta.seg / 300) * 5, libre = !!es || x === p.posible, frente = ev.objetivoMin ? Math.round(x.ruta.seg / 60) - ev.objetivoMin : null, obj = ev.objetivoMin ? horasMin(ev.objetivoMin * 60) : '';
  return <section className="banda ritmo"><h2>{T.titulo}</h2>
    <div className="elige" role="group" aria-label={T.como}>{[true, false].map((g) => <button type="button" key={String(g)} aria-pressed={grupo === g} onClick={() => elige(g)}>{g ? T.grupo : T.solo}</button>)}</div>
    <div className="elige ri-m" role="group" aria-label={T.esfuerzo}>{MODOS.filter((m) => m !== 'objetivo' || ev.objetivoMin).map((m) => <button type="button" key={m} aria-pressed={modo === m} onClick={() => pon(m)}>{m === 'objetivo' ? T.miObjetivo(obj) : T.modo[m]}</button>)}</div>
    {modo === 'objetivo' && ev.objetivoMin! < 1440 && <CambiaObjetivo min={ev.objetivoMin!} onMin={onObjetivo} />}
    {ed && <p>{T.edicion(dia(ed.t), horasMin(ed.seg), ent(ed.media), ent(ed.norm))}</p>}
    <p className="frase">{es ? `${T.modoQ[modo as Esfuerzo]} ${T.tardas(horasMin(x.ruta.seg), ent(x.ruta.media))}${frente === null ? '' : ` ${T.frente(frente)}`}` : o ? `${T.pide(obj, ent(o.ruta.media))} ${de ? T.propio(ent(de.w), horasMin(de.h * 3600), dia(de.t)) : T.tabla(ent(o.aguanta.w))} ${nivel === 'poco' ? T.poco(ent(Math.max(1, Math.round(o.ruta.media) - Math.round(de!.w)))) : T.nivel[nivel!]}` : p.imposible ? T.imposible(obj) : T.sinObjetivo}{!es && x === p.posible && ` ${T.posible(horasMin(prop * 60))}`}</p>
    {libre && prop !== ev.objetivoMin && <div className="acciones izq"><button type="button" className="b sec" onClick={() => onObjetivo(prop)}>{T.pon(horasMin(prop * 60))}</button></div>}
    <h3>{es ? T.planModo[modo as Esfuerzo] : x === p.posible ? T.planPosible : T.planObjetivo(obj)}</h3>
    <dl className="datos"><Dato n={T.llano} v={ent(a5(x.ruta.llano))} u="W" /><Dato n={T.media} v={ent(x.ruta.media)} u="W" /><Dato n={T.tiempo} v={horasMin(x.ruta.seg)} u="h" /><Dato n={T.vel} v={km1(ev.recorrido.distanciaKm / (x.ruta.seg / 3600))} u="km/h" /></dl>
    {x.puertos.length > 0 && <ol className="ri-p">{x.puertos.map((q, i) => <li key={q.puerto.iniKm}><button type="button" onClick={() => onKm(q.puerto.iniKm)}><span className="r-txt"><b>{T.tramo(km1(q.puerto.iniKm), km1(q.puerto.finKm))}</b><small>{T.detalle(km1(q.puerto.longitudKm), pct(q.puerto.pendienteMedia), ent(q.seg / 60))}</small>{ed?.puertos.has(q.puerto.iniKm) && <small className="ri-ed">{T.aquel(dia(ed.t), ent(ed.puertos.get(q.puerto.iniKm)!.w), ent(ed.puertos.get(q.puerto.iniKm)!.seg / 60))}</small>}{i === 0 && x.puertos.length > 1 && <small>{T.primero}</small>}</span><span className="ri-w"><b>{entre(q.w)}<small>W</small></b><small>{T.arriba(horaDePaso(ev.salida, q.fin).hora)}</small></span></button></li>)}</ol>}
    <ul className="frases"><li>{T.regla(a5(Math.min(x.ruta.llano * 1.25, p.tope)))}</li><li>{T.baja}</li>{corto && <li>{corto.hora ? T.cortoH(ftp, dia(corto.t), ent(corto.w)) : T.corto(ftp, dia(corto.t), ent(corto.w), horasMin(corto.seg))}</li>}</ul>
    <p className="ayuda">{aj!.error === null ? T.sinAjuste(aj!.n) : T.ajuste(aj!.n, Math.max(1, Math.round(aj!.error * 100)))} {T.nota(ftp)}{grupo && <Duda de={T.grupo}>{deEd ? T.queGrupoEd(dia(ed!.t)) : T.queGrupo}</Duda>}</p></section>;
}
