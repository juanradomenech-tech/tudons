import { type PointerEvent, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { conSigno, diaLocal, ent, horaLocal, horasMin, hoyIso, km1 } from '../lib/formato';
import { banda, HABITUAL, indices, PARTES, recetaBuena, type IndiceDia, type Medido, type Receta } from '../lib/indiceTudons';
import { destacado } from '../lib/informe';
import { nombreP } from '../lib/nombreP';
import { useSesion } from '../lib/sesion';
import { diasTension } from '../lib/tension';
import { diasOrdenados, type DatosWhoop } from '../lib/whoop';
import { Duda } from './Duda';
import type { Cargas } from './Forma';
import { Tension } from './Tension';
import { TensionDias } from './TensionDias';
const T = t.indiceT;
/** El círculo, girado un 10 % a la izquierda y otro 10 % hacia arriba: se desplaza y se estrecha como en una esfera. */
const GIRO = 'translate(84 84) rotate(-135) scale(.9592 1) rotate(135) translate(-100 -100)';
/** El número no se deforma con el círculo (quedaba raro): va entero, girado 5° a la derecha. */
const NUMERO = 'translate(84 84) rotate(5) scale(.96) translate(-100 -100)';
/** Hasta dónde llega el naranja dentro de la bola: de abajo arriba, con una ola suave. */
export const ola = (v: number) => { const y = 180 - 1.6 * v; return `M10 ${y}C40 ${y - 9} 70 ${y - 9} 100 ${y}S160 ${y + 9} 190 ${y}V190H10Z`; };
/**
 * La bola 8 de la marca, con la nota en el centro. Se llena según el índice: el logo es el dato.
 * Tres capas, de abajo arriba: carga, sueño y cuerpo. Su grosor sale de la nota de cada una, sin el peso que tiene, que es secreto.
 */
export function Bola({ v, capas }: { v: number | null; capas?: { carga?: number; sueno?: number; cuerpo?: number } }) {
  const id = useId(), l = capas ? (['carga', 'sueno', 'cuerpo'] as const).flatMap((k) => (capas[k] ? [{ k, x: capas[k]! }] : [])) : [], tot = l.reduce((a, q) => a + q.x, 0); let ac = 0; const alto = l.map((q) => ({ k: q.k, h: ((ac += q.x) / tot) * (v ?? 0) })).reverse();
  return <svg className="bola-i" viewBox="18 18 164 164" aria-hidden="true"><defs>
    <radialGradient id={`${id}n`} cx=".34" cy=".26" r=".85"><stop offset="0" stopColor="#6b6b6b" /><stop offset=".3" stopColor="#2a2a2a" /><stop offset="1" stopColor="#050505" /></radialGradient>
    <radialGradient id={`${id}o`} cx=".34" cy=".2" r=".95"><stop offset="0" stopColor="#ff9a62" /><stop offset=".45" stopColor="#ff671f" /><stop offset="1" stopColor="#b53c05" /></radialGradient>
    <radialGradient id={`${id}s`} cx=".34" cy=".24" r=".95"><stop offset="0" stopColor="#fff" stopOpacity=".28" /><stop offset=".4" stopColor="#fff" stopOpacity="0" /><stop offset=".6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".5" /></radialGradient>
    <radialGradient id={`${id}d`} cx=".3" cy=".25" r=".95"><stop offset=".5" stopColor="#fff" /><stop offset="1" stopColor="#cfcfcf" /></radialGradient>
    <radialGradient id={`${id}a`}><stop offset="0" stopColor="#000" stopOpacity=".62" /><stop offset=".45" stopColor="#000" stopOpacity=".26" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
    <clipPath id={`${id}c`}><circle cx="100" cy="100" r="80" /></clipPath></defs>
    <g className="bo-apoyo" fill={`url(#${id}a)`}><ellipse cx="112" cy="181" rx="86" ry="13" opacity=".6" /><ellipse cx="103" cy="179" rx="44" ry="6.5" /></g><circle cx="100" cy="100" r="80" fill={`url(#${id}n)`} />{v !== null && <g clipPath={`url(#${id}c)`}>{alto.length ? alto.map((q) => <path key={q.k} className={`bo-${q.k}`} d={ola(q.h)} />) : <path d={ola(v)} fill={`url(#${id}o)`} />}<circle cx="100" cy="100" r="80" fill={`url(#${id}s)`} /></g>}<g transform={GIRO}><circle cx="100" cy="100" r="47" className="bo-n" fill={`url(#${id}d)`} /></g><g transform={NUMERO}><text x="100" y={v === 100 ? 117.5 : 121.7} style={v === 100 ? { fontSize: 50 } : undefined}>{v ?? '–'}</text></g><ellipse cx="60" cy="41" rx="13" ry="5.5" fill="#fff" opacity=".5" transform="rotate(-42 60 41)" /></svg>;
}
const h = (m: number) => `${horasMin(m * 60)} h`, tx = (m: Medido) => { const f = m.k === 'vfc' ? (x: number) => `${ent(x)} ms` : m.k === 'rep' ? (x: number) => `${ent(x)} lpm` : m.k === 'rend' || m.k === 'rec' || m.k === 'ef' ? (x: number) => `${ent(x)} %` : m.k === 'o2' ? (x: number) => `${km1(x)} %` : m.k === 'piel' ? (x: number) => `${km1(x)} °C` : m.k === 'resp' || m.k === 'esfuerzo' ? km1 : m.k === 'forma' || m.k === 'fatiga' || m.k === 'pasos' ? ent : m.k === 'frescura' ? conSigno : h; return T.dato(T.d[m.k], f(m.v), m.suele === null ? '' : f(m.suele)); };
const corto = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`));
/** undefined: aún no se sabe; null: no se puede leer. */
export function useReceta() { const { n } = useSesion(), [q, setQ] = useState<Receta | null | undefined>(); useEffect(() => (n === null ? setQ(null) : n?.oir<Receta>('ajustes/indice', (x) => setQ(recetaBuena(x) ? x : null), () => setQ(null))), [n]); return q; }
/** El Índice Tudons, lo primero de la portada. Se toca un día para ver cómo estaba. */
export function IndiceTudons({ w, c }: { w: DatosWhoop; c: Cargas }) {
  const { ss, cs } = c, q = useReceta();
  const hoy = hoyIso(), inf = destacado(hoy), l = useMemo(() => (ss && q ? indices(cs, w, hoy, Date.now(), q, 30) : []), [ss, cs, w, hoy, q]), [sel, setSel] = useState<string | null>(null), [sobre, setSobre] = useState<string | null>(null), lista = useRef<HTMLUListElement>(null), alto = useRef(0);
  // Al recorrer los días cambian los textos: la lista no encoge, para que las barras no se muevan debajo del ratón.
  useLayoutEffect(() => { const e = lista.current; if (!e) return; alto.current = Math.max(alto.current, e.offsetHeight); e.style.minHeight = `${alto.current}px`; }, [sobre, sel]);
  useEffect(() => { const f = () => { alto.current = 0; if (lista.current) lista.current.style.minHeight = ''; }; addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const cual = (e: PointerEvent<HTMLElement>) => { const q = e.currentTarget.getBoundingClientRect(); return l[Math.max(0, Math.min(l.length - 1, Math.floor(((e.clientX - q.left) / q.width) * l.length)))].dia; };
  // El ratón enseña el día por el que pasa y, al salir, vuelve al elegido. El dedo lo deja elegido.
  const mueve = (e: PointerEvent<HTMLElement>) => { if (e.pointerType === 'mouse') setSobre(cual(e)); else if (e.buttons) setSel(cual(e)); };
  if (!ss || !q) return null; if (!l.length) return Object.keys(w.dias ?? {}).length ? <section className="itu"><h2>{T.titulo}</h2><div className="itu-c"><Bola v={null} /><p>{T.faltan}</p></div></section> : null;
  const x: IndiceDia = l.find((d) => d.dia === (sobre ?? sel)) ?? l[l.length - 1], hoyEs = x.dia === hoy, i = l.indexOf(x), ant = l[i - 1], dif = ant ? x.v - ant.v : null, b = banda(x.v), cu = (['corazon', 'recuperacion', 'constantes'] as const).flatMap((p) => (x.partes[p] ? [x.partes[p]!.v] : []));
  return <section className="itu" data-b={b}><h2>{T.titulo} <Duda de={T.titulo}>{T.que}</Duda></h2>
    <div className="itu-c"><Bola v={x.v} capas={{ carga: x.partes.carga?.v, sueno: x.partes.sueno?.v, ...(cu.length ? { cuerpo: cu.reduce((a, q) => a + q, 0) / cu.length } : {}) }} /><div className="itu-n"><span className="fecha">{hoyEs ? (x.rodado ? T.tras : T.hoy) : corto(x.dia, { weekday: 'long', day: 'numeric', month: 'long' })}</span><strong className="oculto">{x.v}<small>/100</small></strong><b>{T.b[b]}</b>{dif !== null && <p>{T.dif(dif)}</p>}{hoyEs && w.estado?.ultima && <small className="itu-hora">{T.datos(corto(diaLocal(w.estado.ultima / 1000), { weekday: 'long', day: 'numeric', month: 'long' }), horaLocal(w.estado.ultima / 1000), !diasOrdenados(w).some((d) => d.s?.fin && diaLocal(d.s.fin / 1000) === hoy))}</small>}</div>
      <ul className="itu-p" ref={lista}>{PARTES.map((p) => { const y = x.partes[p]; return <li key={p} data-p={p} className={y ? '' : 'falta'}><span>{T.p[p]}</span><b>{y ? y.v : '–'}</b><i style={{ ['--v' as string]: `${y?.v ?? 0}%` }}><u style={{ left: `${HABITUAL}%` }} /></i><small>{y ? y.datos.map(tx).join('. ') : T.sinDato}</small></li>; })}</ul>
      {l.length > 1 && <ol className="itu-h" onPointerDown={mueve} onPointerMove={mueve} onPointerLeave={() => setSobre(null)} aria-label={T.dias} style={{ ['--h' as string]: HABITUAL / 100 }}>{l.map((d, k) => <li key={d.dia} className={(l.length - 1 - k) % 5 || (k !== i && Math.abs(k - i) < 4) ? undefined : 'quinto'}><button type="button" aria-pressed={d === x} aria-label={T.dia(corto(d.dia, { weekday: 'long', day: 'numeric', month: 'long' }), d.v)} onClick={() => setSel(d.dia)}><b>{d.v}</b><span><i style={{ height: `${d.v}%` }} /></span><small>{d.dia.endsWith('-01') ? corto(d.dia, { day: 'numeric', month: 'short' }) : <>{corto(d.dia, { day: 'numeric' })}<em> {corto(d.dia, { month: 'short' })}</em></>}</small></button></li>)}</ol>}</div>
    {x.avisos.length > 0 && <p className="itu-a"><b>{T.resta}</b> {x.avisos.map((k) => T.a[k]).join(', ')}.</p>}
    {inf && <Link className="itu-i" to={`/informe/${inf.id}`}>{t.informe.enlace(nombreP(inf))}</Link>}
    <Tension c={c} /><p className="ayuda">{T.nota}</p><TensionDias l={diasTension(c.yo?.tension ?? [], hoy, 30)} titulo={t.tension.dias} /></section>;
}
