import { useMemo, useState } from 'react';
import { t } from '../i18n/es';
import { conSigno, ent, horasMin, hoyIso } from '../lib/formato';
import { banda, HABITUAL, indices, PESOS, type IndiceDia, type Medido, type Parte } from '../lib/indiceTudons';
import type { DatosWhoop } from '../lib/whoop';
import { Duda } from './Duda';
import type { Cargas } from './Forma';
const T = t.indiceT, PS = Object.keys(PESOS) as Parte[], COLS = 10;
/** Una piedra Rosetta con tres escrituras: latidos, lunas y trazos. Cada franja se enciende según su nota: el logo es el dato. */
export function Piedra({ partes }: { partes: Partial<Record<Parte, { v: number }>> }) {
  return <svg className="piedra" viewBox="0 0 124 148" aria-hidden="true"><path className="pi-b" d="M34 5 92 3 114 17 119 108 105 142 11 144 5 47Z" />{PS.map((p, b) => { const on = Math.round(((partes[p]?.v ?? 0) / 100) * COLS * 2); return <g key={p} data-p={p}>{b > 0 && <path className="pi-l" d={`M14 ${14 + b * 42}H110`} />}{Array.from({ length: COLS * 2 }, (_, i) => { const x = 27.5 + Math.floor(i / 2) * 8.4, y = 27 + b * 42 + (i % 2) * 15, c = i < on ? 'si' : 'no'; return p === 'corazon' ? <circle key={i} className={c} cx={x} cy={y} r={2.9} /> : p === 'sueno' ? <path key={i} className={c} d={`M${x + 1.6} ${y - 4.4}a4.6 4.6 0 1 0 0 8.8a5.2 5.2 0 0 1 0-8.8Z`} /> : <path key={i} className={`${c} pi-t`} d={`M${x - 1.8} ${y + 4.6}L${x + 1.8} ${y - 4.6}`} />; })}</g>; })}</svg>;
}
const h = (m: number) => `${horasMin(m * 60)} h`, tx = (m: Medido) => { const f = m.k === 'vfc' ? (x: number) => `${ent(x)} ms` : m.k === 'rep' ? (x: number) => `${ent(x)} lpm` : m.k === 'rend' ? (x: number) => `${ent(x)} %` : m.k === 'frescura' ? conSigno : h; return T.dato(T.d[m.k], f(m.v), m.suele === null ? '' : f(m.suele)); };
const corto = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`));
/** El Índice Tudons, lo primero de la portada. Se toca un día para ver cómo estaba. */
export function IndiceTudons({ w, c: { ss, cs } }: { w: DatosWhoop; c: Cargas }) {
  const hoy = hoyIso(), l = useMemo(() => (ss ? indices(cs, w, hoy, Date.now(), 14) : []), [ss, cs, w, hoy]), [sel, setSel] = useState<string | null>(null);
  if (!ss) return null; if (!l.length) return Object.keys(w.dias ?? {}).length ? <section className="itu"><h2>{T.titulo}</h2><div className="itu-c"><Piedra partes={{}} /><p>{T.faltan}</p></div></section> : null;
  const x: IndiceDia = l.find((d) => d.dia === sel) ?? l[l.length - 1], hoyEs = x.dia === hoy, i = l.indexOf(x), ant = l[i - 1], dif = ant ? x.v - ant.v : null, b = banda(x.v);
  return <section className="itu" data-b={b}><h2>{T.titulo} <Duda de={T.titulo}>{T.que}</Duda></h2>
    <div className="itu-c"><Piedra partes={x.partes} /><div className="itu-n"><span className="fecha">{hoyEs ? (x.rodado ? T.tras : T.hoy) : corto(x.dia, { weekday: 'long', day: 'numeric', month: 'long' })}</span><strong>{x.v}<small>/100</small></strong><b>{T.b[b]}</b>{dif !== null && <p>{T.dif(dif)}</p>}</div>
      <ul className="itu-p">{PS.map((p) => { const q = x.partes[p]; return <li key={p} data-p={p} className={q ? '' : 'falta'}><span>{T.p[p]}</span><b>{q ? q.v : '–'}</b><i style={{ ['--v' as string]: `${q?.v ?? 0}%` }}><u style={{ left: `${HABITUAL}%` }} /></i><small>{q ? q.datos.map(tx).join('. ') : T.sinDato}</small></li>; })}</ul></div>
    {x.avisos.length > 0 && <p className="itu-a"><b>{T.resta}</b> {x.avisos.map((k) => T.a[k]).join('. ')}.</p>}
    {l.length > 1 && <ol className="itu-h" aria-label={T.dias} style={{ ['--h' as string]: HABITUAL / 100 }}>{l.map((d) => <li key={d.dia}><button type="button" aria-pressed={d === x} aria-label={T.dia(corto(d.dia, { weekday: 'long', day: 'numeric', month: 'long' }), d.v)} onClick={() => setSel(d.dia)}><b>{d.v}</b><span><i style={{ height: `${d.v}%` }} /></span><small>{corto(d.dia, { day: 'numeric' })}</small></button></li>)}</ol>}
    <p className="ayuda">{T.nota}</p></section>;
}
