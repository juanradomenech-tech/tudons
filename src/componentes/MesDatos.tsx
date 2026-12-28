import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { horasMin, hoyIso, km1 } from '../lib/formato';
import { diaDeCiclo, mesDatos, mesesEntre } from '../lib/mesDatos';
import type { DiaWhoop } from '../lib/whoop';
import { useCargas } from './Forma';
import { Garmin } from './Garmin';
import { Paneles, type Serie } from './Paneles';
const T = t.mesD, DIA = 864e5;

/** El mes entero en paneles con los mismos días uno debajo de otro: bici arriba, cuerpo abajo. */
export function MesDatos({ l }: { l: DiaWhoop[] }) {
  const { ss, cs, cargar } = useCargas(), hoy = hoyIso(), meses = useMemo(() => { const d = l.filter((x) => x.r || x.s).map(diaDeCiclo).filter((x): x is string => !!x).sort()[0]; return mesesEntre((d ?? hoy).slice(0, 7), hoy.slice(0, 7)); }, [l, hoy]);
  const [im, setIm] = useState<number | null>(null), [sel, setSel] = useState<string | null>(null), i = im ?? meses.length - 1, mes = meses[Math.min(i, meses.length - 1)];
  const ds = useMemo(() => mesDatos(l, cs, ss ?? [], mes, hoy), [l, cs, ss, mes, hoy]), ult = [...ds].reverse().find((d) => d.rec !== null || d.sueno !== null || !!d.carga) ?? ds[0], act = ds.find((d) => d.dia === sel) ?? ult, ia = ds.indexOf(act);
  const nombre = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`)), titulo = T.titulo(nombre(`${mes}-15`, { month: 'long', year: 'numeric' }));
  const series: Serie[] = [...(cs.length ? [{ k: 'carga' as const, n: T.n.carga, v: ds.map((d) => d.carga) }] : []), { k: 'esf', n: T.n.esf, v: ds.map((d) => d.esf), curso: (k) => ds[k].enCurso }, { k: 'rec', n: T.n.rec, v: ds.map((d) => d.rec) }, { k: 'sueno', n: T.n.sueno, v: ds.map((d) => d.sueno), fases: ds.map((d) => d.fases) }];
  const cada = innerWidth < 640 ? 5 : innerWidth < 960 ? 2 : 1, ini = new Date(`${mes}-01T00:00`).getTime(), ir = (d: number) => { setIm(i + d); setSel(null); };
  return <section className="bloque mes-c"><div className="noche-cab"><h2>{titulo}</h2>{meses.length > 1 && <div className="acciones izq"><button className="b sec" disabled={i <= 0} onClick={() => ir(-1)}>{t.cuerpo.antes}</button><button className="b sec" disabled={i >= meses.length - 1} onClick={() => ir(1)}>{t.cuerpo.despues}</button></div>}</div>
    <p className="ayuda">{T.intro}</p>{Date.now() - ini > 56 * DIA && <Garmin alCambiar={cargar} desde={ini} hasta={ini + 32 * DIA} breve />}
    <div className="mc-dia"><b>{nombre(act.dia, { weekday: 'long', day: 'numeric', month: 'long' })}</b>{act.salidas.length ? act.salidas.map((s) => <Link key={s.id} to={`/salida/${s.id}`}>{s.nombre}, {s.resumen.distanciaKm >= 0.1 ? `${km1(s.resumen.distanciaKm)} km` : `${horasMin(s.resumen.marcha)} h`}</Link>) : <span>{act.dia > hoy ? T.porVenir : T.sinBici}</span>}</div>
    <Paneles titulo={titulo} series={series} i={ia} onI={(k) => setSel(ds[k].dia)} cols={ds.map((d, k) => ({ id: d.dia, rot: k === 0 || (k + 1) % cada === 0 ? String(k + 1) : '', larga: nombre(d.dia, { weekday: 'long', day: 'numeric', month: 'long' }) }))} />
    <p className="ayuda">{T.nota}{cs.length === 0 && ss && ` ${T.sinCarga}`}{ds.some((d) => d.estimada) && ` ${t.forma.estimada}`}</p></section>;
}
