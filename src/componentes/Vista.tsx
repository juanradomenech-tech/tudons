import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Recorrido } from '@tudons/core';
import { t } from '../i18n/es';
import { Trazo } from './Trazo';
const T = t.vista, V = ['tarjetas', 'lista'] as const;
export type Vista = (typeof V)[number];
/** Tarjetas o lista. Cada pantalla recuerda la suya en este aparato. */
export function useVista(donde: 'salidas' | 'eventos') {
  const k = `tudons-vista-${donde}`, [v, setV] = useState<Vista>(() => { try { return localStorage.getItem(k) === 'lista' ? 'lista' : 'tarjetas'; } catch { return 'tarjetas'; } });
  return [v, (x: Vista) => { setV(x); try { localStorage.setItem(k, x); } catch { /* solo dura esta visita */ } }] as const;
}
export const ElegirVista = ({ v, onV }: { v: Vista; onV: (v: Vista) => void }) => <div className="elige elige-v" role="group" aria-label={T.titulo}>{V.map((x) => <button type="button" key={x} aria-pressed={v === x} onClick={() => onV(x)}>{T[x]}</button>)}</div>;
/** Una salida o un evento en una línea. `cifras`: siempre las mismas y en el mismo orden, para que queden en columnas; vacía, si falta. */
export function Fila({ a, r, fecha, nota, nombre, cifras, v, u }: { a: string; r?: Pick<Recorrido, 'km' | 'lat' | 'lon' | 'esBucle'> | null; fecha: string; nota?: string; nombre: string; cifras: string[]; v: string; u: string }) {
  return <li className="fila"><Link to={a}><span className="fi-t">{r && <Trazo r={r} />}</span><div className="fi-n"><span className="fecha">{fecha}{nota && <i>{nota}</i>}</span><h3>{nombre}</h3></div>
    <p className="fi-c">{cifras.map((c, i) => <span key={i}>{c}</span>)}</p><b className="dato">{v}<small>{u}</small></b></Link></li>;
}
