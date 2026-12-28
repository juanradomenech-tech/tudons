import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { ent, horasMin, hoyIso, km1 } from '../lib/formato';
import { diaDeCiclo, mesDatos, mesesEntre, type DiaDatos } from '../lib/mesDatos';
import type { DiaWhoop } from '../lib/whoop';
import { useCargas } from './Forma';
import { Garmin } from './Garmin';
import { useAncho } from './Perfil';
const T = t.mesD, IZ = 34, ALTO = 92, CAB = 34, SEP = 22, DIA = 864e5;
type K = 'carga' | 'esf' | 'rec' | 'sueno';
/** Tope de cada escala: fijo donde la medida lo tiene, para poder comparar meses. */
const P: { k: K; tx: (v: number) => string; u: string; ejes: (m: number) => number[]; nivel?: (v: number) => string }[] = [
  { k: 'carga', tx: ent, u: '', ejes: (m) => { const p = [25, 50, 100, 200].find((x) => m / x <= 3) ?? 400; return Array.from({ length: Math.max(1, Math.ceil(m / p)) + 1 }, (_, i) => i * p); } },
  { k: 'esf', tx: km1, u: '', ejes: () => [0, 7, 14, 21] },
  { k: 'rec', tx: ent, u: ' %', ejes: () => [0, 50, 100], nivel: (v) => (v >= 67 ? 'alta' : v >= 34 ? 'media' : 'baja') },
  { k: 'sueno', tx: (v) => horasMin(v * 60), u: ' h', ejes: (m) => (m > 540 ? [0, 240, 480, 720] : [0, 240, 480]) },
];

/** El mes entero en paneles con los mismos días uno debajo de otro: bici arriba, cuerpo abajo. */
export function MesDatos({ l }: { l: DiaWhoop[] }) {
  const { ss, cs, cargar } = useCargas(), hoy = hoyIso(), meses = useMemo(() => { const d = l.filter((x) => x.r || x.s).map(diaDeCiclo).filter((x): x is string => !!x).sort()[0]; return mesesEntre((d ?? hoy).slice(0, 7), hoy.slice(0, 7)); }, [l, hoy]);
  const [im, setIm] = useState<number | null>(null), [sel, setSel] = useState<string | null>(null), [ref, w] = useAncho(), i = im ?? meses.length - 1, mes = meses[Math.min(i, meses.length - 1)];
  const ds = useMemo(() => mesDatos(l, cs, ss ?? [], mes, hoy), [l, cs, ss, mes, hoy]), ult = [...ds].reverse().find((d) => d.rec !== null || d.sueno !== null || !!d.carga) ?? ds[0], act = ds.find((d) => d.dia === sel) ?? ult, ia = ds.indexOf(act);
  const ps = P.filter((p) => p.k !== 'carga' || cs.length > 0), H = ps.length * (CAB + ALTO + SEP) + 6, paso = (w - IZ) / ds.length, an = Math.max(3, Math.min(24, paso * 0.72)), cada = paso < 17 ? 5 : paso < 24 ? 2 : 1;
  const v = (d: DiaDatos, k: K) => d[k], cuenta = (d: DiaDatos, k: K) => v(d, k) !== null && !(k === 'esf' && d.enCurso), media = (k: K) => { const x = ds.filter((d) => cuenta(d, k)).map((d) => v(d, k)!); return x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; };
  const nombre = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`)), dice = (d: DiaDatos, p: (typeof P)[number]) => { const x = v(d, p.k); return x === null ? '–' : `${p.tx(x)}${p.u}${p.k === 'esf' && d.enCurso ? ` ${T.hastaAhora}` : ''}`; };
  const mover = (e: PointerEvent<SVGSVGElement>) => { const q = e.currentTarget.getBoundingClientRect(); setSel(ds[Math.max(0, Math.min(ds.length - 1, Math.floor((e.clientX - q.left - IZ) / paso)))].dia); };
  const tecla = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); setSel(ds[Math.max(0, Math.min(ds.length - 1, ia + d))].dia); } };
  const ini = new Date(`${mes}-01T00:00`).getTime(), ir = (d: number) => { setIm(i + d); setSel(null); };
  return <section className="bloque mes-c"><div className="noche-cab"><h2>{T.titulo(nombre(`${mes}-15`, { month: 'long', year: 'numeric' }))}</h2>{meses.length > 1 && <div className="acciones izq"><button className="b sec" disabled={i <= 0} onClick={() => ir(-1)}>{t.cuerpo.antes}</button><button className="b sec" disabled={i >= meses.length - 1} onClick={() => ir(1)}>{t.cuerpo.despues}</button></div>}</div>
    <p className="ayuda">{T.intro}</p>{Date.now() - ini > 56 * DIA && <Garmin alCambiar={cargar} desde={ini} hasta={ini + 32 * DIA} breve />}
    <div className="mc-dia"><b>{nombre(act.dia, { weekday: 'long', day: 'numeric', month: 'long' })}</b>{act.salidas.length ? act.salidas.map((s) => <Link key={s.id} to={`/salida/${s.id}`}>{s.nombre}, {s.resumen.distanciaKm >= 0.1 ? `${km1(s.resumen.distanciaKm)} km` : `${horasMin(s.resumen.marcha)} h`}</Link>) : <span>{act.dia > hoy ? T.porVenir : T.sinBici}</span>}</div>
    <div ref={ref} className="lienzo">{w > 0 && <svg width={w} height={H + 20} role="slider" tabIndex={0} aria-label={T.titulo(nombre(`${mes}-15`, { month: 'long', year: 'numeric' }))} aria-valuemin={1} aria-valuemax={ds.length} aria-valuenow={ia + 1} aria-valuetext={`${nombre(act.dia, { weekday: 'long', day: 'numeric', month: 'long' })}. ${ps.map((p) => `${T.n[p.k]}: ${dice(act, p)}`).join('. ')}`} onKeyDown={tecla} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }}>
      <rect x={IZ + ia * paso} y={CAB - 4} width={paso} height={H - CAB} className="m-sel" />
      {ps.map((p, j) => {
        const y0 = j * (CAB + ALTO + SEP) + CAB + ALTO, ejes = p.ejes(Math.max(0, ...ds.map((d) => v(d, p.k) ?? 0))), tope = Math.max(ejes[ejes.length - 1], ...ds.map((d) => v(d, p.k) ?? 0)), y = (x: number) => y0 - (x / tope) * ALTO, m = media(p.k);
        return <g key={p.k} data-p={p.k}><text x={0} y={y0 - ALTO - 14} className="mc-n">{T.n[p.k]}</text><text x={w} y={y0 - ALTO - 14} textAnchor="end" className="mc-v">{dice(act, p)}{m !== null && <tspan className="mc-m">{`  ${T.media} ${p.tx(m)}${p.u}`}</tspan>}</text>
          {ejes.map((q) => <g key={q}><line x1={IZ} x2={w} y1={y(q)} y2={y(q)} className="g-reja" /><text x={0} y={y(q) + 4} className="eje">{p.k === 'sueno' ? q / 60 : q}</text></g>)}
          {ds.map((d, k) => { const x = v(d, p.k); return x ? <rect key={d.dia} data-n={p.nivel?.(x)} className={`${d === act ? '' : 'otra'}${p.k === 'esf' && d.enCurso ? ' curso' : ''}`} x={IZ + k * paso + (paso - an) / 2} y={y(x)} width={an} height={Math.max(1.5, y0 - y(x))} rx={Math.min(3, an / 4)} /> : null; })}
          {m !== null && m > 0 && <line x1={IZ} x2={w} y1={y(m)} y2={y(m)} className="mc-med" />}</g>; })}
      {ds.map((d, k) => ((k + 1) % cada === 0 || k === 0) && <text key={d.dia} x={IZ + (k + 0.5) * paso} y={H + 12} textAnchor="middle" className={d === act ? 'eje m-act' : 'eje'}>{k + 1}</text>)}</svg>}</div>
    <p className="ayuda">{T.nota}{cs.length === 0 && ss && ` ${T.sinCarga}`}{ds.some((d) => d.estimada) && ` ${t.forma.estimada}`}</p></section>;
}
