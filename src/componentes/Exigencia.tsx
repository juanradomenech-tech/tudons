import { useMemo, useState } from 'react';
import { t } from '../i18n/es';
import type { Evento } from '../lib/eventos';
import { ent, horasMin } from '../lib/formato';
import type { Modelo } from '../lib/pico';
import { cumplido, exige, type Exige } from '../lib/preparacion';
import type { Salida } from '../lib/salidas';
import type { DatosWhoop } from '../lib/whoop';
import type { Cargas } from './Forma';
const T = t.exige, tx = (k: Exige['k'], v: number) => (k === 'horas' ? `${horasMin(v * 3600)} h` : k === 'subida' ? `${ent(v)} m` : `${ent(v)} min`);
/** Lo que pide el evento frente a lo más que se ha hecho en seis semanas: dice qué falta entrenar, no solo cuánta carga. */
export function Exigencia({ ev, ss }: { ev: Evento; ss: Salida[] }) {
  const l = useMemo(() => exige(ev, ss), [ev, ss]), peor = l.reduce((a, b) => (b.tiene / b.pide < a.tiene / a.pide ? b : a)), falta = peor.tiene / peor.pide < 0.8;
  return <div className="exige"><h3>{T.titulo(ev.nombre)}</h3><p className="ayuda">{T.intro}</p><ul className="zonas tres">{l.map((x) => { const p = Math.min(100, Math.round((x.tiene / x.pide) * 100)); return <li key={x.k}><span>{T.n[x.k]}</span><b>{tx(x.k, x.tiene)}<small>{T.de(tx(x.k, x.pide))}</small></b><i style={{ ['--v' as string]: `${p}%` }} /></li>; })}</ul><p className="ayuda">{falta ? T.falta[peor.k] : T.bien}</p></div>;
}
/** Lo que decía el plan y lo que se ha hecho. Se calcula al abrirlo: hay que rehacer el plan de cada día. */
export function Cumple({ c: { ss, cs, yo }, w, hoy, evs, modelo }: { c: Cargas; w?: DatosWhoop | null; hoy: string; evs: Evento[]; modelo: Modelo }) {
  const [ve, setVe] = useState(false), x = useMemo(() => (ve && ss && yo ? cumplido({ ss, cs, yo, evs, w, modelo }, hoy) : null), [ve, ss, cs, yo, evs, w, modelo, hoy]);
  return <details className="ver-t" onToggle={(e) => setVe(e.currentTarget.open)}><summary>{T.cumple}</summary>{ve && (x ? <ul className="frases"><li>{T.hecho(x.dias, ent(x.tocaba), ent(x.hecho), x.tocaba ? Math.round((x.hecho / x.tocaba) * 100) : null)}</li>{x.previsto !== null && x.real !== null && <li>{T.previsto(ent(x.previsto), ent(x.real))}</li>}</ul> : <p className="ayuda">{T.pronto}</p>)}</details>;
}
