import { t } from '../i18n/es';
import { diaLocal, horasMin } from '../lib/formato';
import { barras, mover, nombre, rango, TIPOS, valido, type Periodo } from '../lib/periodo';
import type { Salida } from '../lib/salidas';
const T = t.periodo;
/** Selector de periodo y horas en marcha de ese periodo. Todo lo que hay debajo sigue esta selección. */
export function Periodos({ p, onP, ss, primera }: { p: Periodo; onP: (p: Periodo) => void; ss: Salida[]; primera: number }) {
  const hoy = diaLocal(Date.now() / 1000), bien = valido(p), nav = p.tipo !== 'todo' && p.tipo !== 'fechas', r = bien ? rango(p, primera) : null;
  const b = bien ? barras(p, primera) : null, v = b?.l.map((x) => ss.filter((s) => s.inicio * 1000 >= x.ini && s.inicio * 1000 < x.fin).reduce((q, s) => q + s.resumen.marcha, 0)) ?? [], tope = Math.max(1, ...v), n = v.length, cada = n <= 12 ? 1 : Math.ceil(n / 7);
  const elegir = (tipo: Periodo['tipo']) => { if (tipo !== 'fechas') return onP({ tipo }); const [x, y] = bien ? rango(p, primera) : rango({ tipo: 'mes' }, primera); onP({ tipo, a: diaLocal(x / 1000), b: [diaLocal(y / 1000 - 3600), hoy].sort()[0] }); };
  return <section className="semanas"><div className="elige" role="group" aria-label={T.titulo}>{TIPOS.map((x) => <button key={x} aria-pressed={p.tipo === x} onClick={() => elegir(x)}>{T.t[x]}</button>)}</div>
    {p.tipo === 'fechas' && <div className="fechas"><label className="campo">{T.desde}<input type="date" max={hoy} value={p.a ?? ''} onChange={(e) => onP({ ...p, a: e.target.value })} /></label><label className="campo">{T.hasta}<input type="date" max={hoy} value={p.b ?? ''} onChange={(e) => onP({ ...p, b: e.target.value })} /></label></div>}
    {!bien ? <p className="error" role="alert">{T.mal}</p> : <><div className="nav-p">{nav && <button className="flecha" aria-label={T.antes[p.tipo as 'mes']} onClick={() => onP(mover(p, -1))}>‹</button>}<h2 aria-live="polite">{nombre(p, primera)}</h2>{nav && <button className="flecha" aria-label={T.despues[p.tipo as 'mes']} disabled={r![1] > Date.now()} onClick={() => onP(mover(p, 1))}>›</button>}</div>
      <h3>{T.horas[b!.paso]}</h3><ol style={{ gap: n > 14 ? 2 : undefined }}>{b!.l.map((x, i) => { const c = <><b>{v[i] && n <= 12 ? horasMin(v[i]) : ''}</b><span style={{ ['--v' as string]: `${(v[i] / tope) * 100}%` }} /><small>{i % cada === 0 && (n <= 12 || i < n - 1) ? x.corta : ''}</small></>, et = `${x.larga}: ${horasMin(v[i])} h`; return <li key={x.ini} title={et}>{x.ir ? <button aria-label={et} onClick={() => onP(x.ir!)}>{c}</button> : <div role="img" aria-label={et}>{c}</div>}</li>; })}</ol></>}
  </section>;
}
