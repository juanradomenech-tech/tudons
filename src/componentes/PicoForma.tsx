import { useEffect, useMemo, useState, type FormEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { leerEventos, repartir, type Evento } from '../lib/eventos';
import { forma } from '../lib/forma';
import { diaLocal, diasHasta, ent, horasMin, hoyIso } from '../lib/formato';
import { hechosHoy } from '../lib/realizado';
import { aprende, cargaDia, diasUsuales, dudosas, extremos, historia, hoyToca, MIN_TESTS, planear, suaviza, type Aprendido, type DiaPlan, type Pico, type Plan, type Modelo, type Tipo } from '../lib/pico';
import { deducir, guardarPico, guardarTest, quitarTest } from '../lib/salidas';
import type { DatosWhoop } from '../lib/whoop';
import type { Cargas } from './Forma';
import { useAncho } from './Perfil';
const T = t.pico, DIA = 864e5, f = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`)), corta = (d: string) => f(d, { day: 'numeric', month: 'short' }), mas = (d: string, n: number) => new Date(Date.parse(`${d}T00:00Z`) + n * DIA).toISOString().slice(0, 10);
/** Carga por hora habitual: los últimos 90 días o, si apenas hay, todo. */
const ritmo = ({ ss, cs }: Cargas) => { const de = (d: number) => { const a = Date.now() - d * DIA, c = cs.filter((x) => x.t > a).reduce((q, x) => q + x.v, 0), h = (ss ?? []).filter((s) => s.inicio * 1000 > a).reduce((q, s) => q + s.resumen.marcha / 3600, 0); return h > 5 ? c / h : 0; }; return de(90) || de(36500); };
const horasSem = ({ ss }: Cargas) => (ss ?? []).filter((s) => s.inicio * 1000 > Date.now() - 42 * DIA).reduce((q, s) => q + s.resumen.marcha / 3600, 0) / 6;

/** El plan de carga hasta el día elegido, y lo que toca hoy. */
export function PicoForma({ c, w }: { c: Cargas; w?: DatosWhoop | null }) {
  const { ss, cs, yo } = c, hoy = hoyIso(), [evs, setEvs] = useState<Evento[] | null>(null), [edita, setEdita] = useState(false), pico = yo?.pico ?? null, porHora = useMemo(() => ritmo(c), [ss, cs]);
  useEffect(() => { leerEventos().then(async (l) => setEvs(repartir(l.filter((e) => !e.ejemplo), hoyIso(), await hechosHoy(l)).proximos), () => setEvs([])); }, []);
  const fijos = useMemo(() => (evs ?? []).filter((e) => e.fecha !== pico?.fecha).map((e) => ({ dia: e.fecha, carga: ((e.objetivoMin ? e.objetivoMin / 60 : e.recorrido.distanciaKm / 22) * porHora * 1.05) })), [evs, pico, porHora]);
  const sabe = useMemo(() => aprende(cs, yo?.tests ?? [], hoy), [cs, yo, hoy]);
  const plan = useMemo(() => (pico && evs && pico.fecha > hoy ? planear({ cs, porHora, usual: horasSem(c), hoy, pico, fijos, modelo: sabe.modelo, ultimoTest: yo?.tests?.at(-1)?.dia }) : null), [cs, ss, porHora, hoy, pico, fijos, evs, sabe, yo]);
  if (!ss || !evs) return null; const hay = historia(cs, hoy).length >= 14; if (!hay) return null;
  const guarda = async (p: Pico | null) => { await guardarPico(p); setEdita(false); c.cargar(); }, ev = evs.find((e) => e.id === pico?.evento && e.fecha === pico.fecha);
  if (!pico || edita || pico.fecha <= hoy || !plan) return <section className="bloque pico"><h2>{T.titulo}</h2>{pico && pico.fecha <= hoy && <p className="frase">{pico.fecha === hoy ? T.esHoy : T.fue(f(pico.fecha, { day: 'numeric', month: 'long' }))}</p>}<p className="ayuda">{T.intro}</p><Formulario pico={edita ? pico : null} evs={evs} horas={horasSem(c)} usuales={diasUsuales(cs, hoy)} onGuardar={guarda} onCerrar={edita ? () => setEdita(false) : undefined} /></section>;
  return <Vista {...{ c, w, plan, pico, ev, hoy, sabe }} onEditar={() => setEdita(true)} onQuitar={() => guarda(null)} />;
}
const SEM = [1, 2, 3, 4, 5, 6, 0], resto = (l: number[]) => SEM.filter((d) => !l.includes(d));
function Formulario({ pico, evs, horas, usuales, onGuardar, onCerrar }: { pico: Pico | null; evs: Evento[]; horas: number; usuales: number[]; onGuardar: (p: Pico) => Promise<void>; onCerrar?: () => void }) {
  const hoy = hoyIso(), min = mas(hoy, 3), l = evs.filter((e) => e.fecha >= min), [fecha, setFecha] = useState(pico?.fecha ?? ''), [dias, setDias] = useState<number[]>(pico ? resto(pico.libres) : usuales), [h, setH] = useState(pico?.horas ? String(pico.horas).replace('.', ',') : ''), [mal, setMal] = useState('');
  const ev = l.find((e) => e.fecha === fecha), enviar = async (e: FormEvent) => { e.preventDefault(); const n = h.trim() ? Number(h.trim().replace(',', '.')) : null; if (!fecha || fecha < min || fecha > mas(hoy, 400)) return setMal(T.malFecha(corta(min))); if (n !== null && !(n >= 1 && n <= 40)) return setMal(T.malHoras); if (dias.length < 2) return setMal(T.malDias); try { await onGuardar({ fecha, ...(ev ? { evento: ev.id } : {}), libres: resto(dias), horas: n }); } catch { setMal(t.form.e.guardar); } };
  return <form className="pi-f" onSubmit={enviar} noValidate>
    {l.length > 0 && <label className="campo">{T.elige}<select value={ev?.id ?? ''} onChange={(e) => { const x = l.find((q) => q.id === e.target.value); setFecha(x?.fecha ?? ''); setMal(''); }}><option value="">{T.otra}</option>{l.map((e) => <option key={e.id} value={e.id}>{e.nombre}, {corta(e.fecha)}</option>)}</select></label>}
    <label className="campo">{T.fecha}<input type="date" value={fecha} min={min} max={mas(hoy, 400)} onChange={(e) => { setFecha(e.target.value); setMal(''); }} /></label>
    <fieldset className="campo"><legend>{T.dias}</legend><div className="elige">{SEM.map((d) => <button type="button" key={d} aria-pressed={dias.includes(d)} aria-label={T.semana[d]} onClick={() => { setDias(dias.includes(d) ? dias.filter((x) => x !== d) : [...dias, d]); setMal(''); }}>{T.inicial[d]}</button>)}</div><span className="ayuda">{T.diasAyuda(dias.length)}</span></fieldset>
    <label className="campo">{T.horas}<input inputMode="decimal" maxLength={4} value={h} onChange={(e) => { setH(e.target.value); setMal(''); }} /><span className="ayuda">{T.ahora(horasMin(horas * 3600))}</span></label>
    {mal && <p className="error" role="alert">{mal}</p>}<div className="acciones izq"><button className="b">{T.crear}</button>{onCerrar && <button type="button" className="b sec" onClick={onCerrar}>{t.comun.cancelar}</button>}</div></form>;
}
const rango = (m: number) => horasMin(m * 60);
function Vista({ c, w, plan, pico, ev, hoy, sabe, onEditar, onQuitar }: { sabe: Aprendido; c: Cargas; w?: DatosWhoop | null; plan: Plan; pico: Pico; ev?: Evento; hoy: string; onEditar: () => void; onQuitar: () => void }) {
  const { cs, ss, yo } = c, ftp = useMemo(() => { const d = deducir([...ss!]); return yo?.ftp || d.aparato.ftp || d.ftp; }, [ss, yo]), hecho = cargaDia(cs).get(hoy) ?? 0, d0 = plan.dias[0], nivel = useMemo(() => forma(cs, w, Date.now(), d0.forma - d0.fatiga)?.nivel ?? null, [cs, w, d0]);
  const h = hoyToca(d0, nivel), pc = (x: number) => (plan.mejor && plan.mejor.v > 0 ? Math.round((x / plan.mejor.v) * 100) : null), como = (x: Tipo, d: DiaPlan) => T.como[x](ftp ? (q: number) => ent(ftp * q) : null, d.fase === 'afinar', Math.floor(d.faltan / 3) % 2 === 0), hechoYa = hecho >= Math.max(20, h.carga * 0.8), pasado = h.carga > 0 && hecho > h.carga * 1.3;
  const sems = useMemo(() => { const r: { a: string; b: string; fase: DiaPlan['fase']; carga: number; min: number }[] = []; let ya = ''; for (const d of plan.dias) { const k = d.fase === 'afinar' ? `a${Math.ceil(d.faltan / 7)}` : `c${Math.floor((d.faltan - plan.afinar - 1) / 7)}`, u = r[r.length - 1]; if (k !== ya) { r.push({ a: d.dia, b: d.dia, fase: d.fase, carga: d.carga, min: d.min }); ya = k; } else { u.b = d.dia; u.carga += d.carga; u.min += d.min; } } return r; }, [plan]);
  const falta = diasHasta(pico.fecha), usual = horasSem(c), [quita, setQuita] = useState(false), usuales = useMemo(() => diasUsuales(cs, hoy), [cs, hoy]), peor = falta > 14 && plan.llega.punta < plan.igual * 0.99;
  return <section className="bloque pico mes-c"><h2>{T.titulo}</h2>
    <p className="frase">{T.para(f(pico.fecha, { day: 'numeric', month: 'long', year: 'numeric' }), falta)}{ev && <> <Link to={`/evento/${ev.id}`}>{ev.nombre}</Link></>}</p>
    <div className="pi-hoy" data-t={h.tipo}><div><span>{T.hoyToca}</span><b>{T.tipo[h.tipo]}</b></div>{h.carga > 0 && <dl><div><dt>{T.carga}</dt><dd>{ent(h.carga)}</dd></div><div><dt>{T.tiempo}</dt><dd>{rango(h.min)}<small>h</small></dd></div></dl>}
      <p>{como(h.tipo, d0)}</p>{h.cambio && <p className="pi-ojo">{T.cambio[h.cambio](T.tipo[d0.tipo].toLowerCase(), ent(d0.carga))}</p>}{hecho > 0 && <p className="pi-ya">{h.tipo === 'descanso' && hecho >= 20 ? T.yaDescanso(ent(hecho)) : pasado ? T.yaMas(ent(hecho)) : hechoYa ? T.ya(ent(hecho)) : T.parte(ent(hecho), ent(Math.max(0, h.carga - hecho)))}</p>}</div>
    {peor && <div className="pi-mal" role="status"><p>{T.peor(7 - pico.libres.length, Math.round([...cargaDia(cs)].filter(([d, x]) => x > 0 && d < hoy && d >= mas(hoy, -84)).length / 12))}</p>{usuales.some((d) => pico.libres.includes(d)) && <button className="b" onClick={async () => { await guardarPico({ ...pico, libres: resto(usuales) }); c.cargar(); }}>{T.misDias(SEM.filter((d) => usuales.includes(d)).map((d) => T.semana[d].toLowerCase()))}</button>}</div>}
    <dl className="datos pi-d"><div><dd>{pc(plan.llega.punta) ?? ent(plan.llega.punta)}{plan.mejor && <small>%</small>}</dd><dt>{T.llegas(plan.mejor ? f(plan.mejor.dia, { month: 'long', year: 'numeric' }) : '')}</dt></div><div><dd>{pc(plan.igual) ?? ent(plan.igual)}{plan.mejor && <small>%</small>}</dd><dt>{T.igual}</dt></div><div><dd>{pc(plan.hoy) ?? ent(plan.hoy)}{plan.mejor && <small>%</small>}</dd><dt>{T.hoy}</dt></div><div><dd>{horasMin(plan.horas * 3600)}<small>h</small></dd><dt>{T.horasPlan(horasMin(usual * 3600))}</dt></div></dl>
    {pico.horas === null && <p className="ayuda">{T.pideMas}</p>}{falta < 21 && <p className="ayuda">{T.poco}</p>}
    {sabe.vatios && <p className="frase">{T.previstos(ent(sabe.vatios(plan.llega.punta)), ent(sabe.margen))}</p>}
    <Grafico modelo={sabe.modelo} cs={cs} plan={plan} hoy={hoy} fecha={pico.fecha} />
    <Dudas c={c} dias={7} titulo />
    <h3>{T.siete}</h3><ol className="pi-7">{plan.dias.slice(1, 8).map((d) => <li key={d.dia} data-t={d.tipo}><span>{f(d.dia, { weekday: 'long', day: 'numeric' })}</span><b>{T.tipo[d.tipo]}</b><span>{d.carga ? T.dia(ent(d.carga), rango(d.min)) : '–'}</span><small>{como(d.tipo, d)}</small></li>)}</ol>
    <details className="ver-t"><summary>{T.semanas}</summary><div className="rueda"><table className="tabla"><thead><tr>{T.col.map((x) => <th key={x} scope="col">{x}</th>)}</tr></thead><tbody>{sems.map((s) => <tr key={s.a}><td>{s.a === s.b ? corta(s.a) : t.forma.del(corta(s.a), corta(s.b))}</td><td>{T.fase[s.fase]}</td><td>{ent(s.carga)}</td><td>{rango(s.min)}</td></tr>)}</tbody></table></div></details>
    <Tests c={c} sabe={sabe} />
    <details className="ver-t"><summary>{T.sabe}</summary>{T.explica.map((x) => <p className="ayuda" key={x}>{x}</p>)}</details>
    <div className="acciones izq"><button className="b sec" onClick={onEditar}>{T.cambiar}</button>{quita ? <><button className="b rojo" onClick={onQuitar}>{T.quitarSi}</button><button className="b texto" onClick={() => setQuita(false)}>{t.comun.cancelar}</button></> : <button className="b texto" onClick={() => setQuita(true)}>{T.quitar}</button>}</div></section>;
}
/** Tu forma pasada y la que saldrá del plan, con sus picos y valles, y la carga de cada día debajo. */
function Grafico({ cs, plan, hoy, fecha, modelo }: { modelo: Modelo; cs: Cargas['cs']; plan: Plan; hoy: string; fecha: string }) {
  const [ref, w] = useAncho(), [sel, setSel] = useState<number | null>(null);
  const l = useMemo(() => [...historia(cs, hoy, modelo).slice(-Math.max(120, Math.min(365, plan.dias.length)) - 1, -1).map((x) => ({ dia: x.dia, punta: x.punta, carga: x.carga, tipo: 'hecho' as const, fase: null })), ...plan.dias, { dia: fecha, punta: plan.llega.punta, carga: 0, tipo: 'pico' as const, fase: null }], [cs, plan, hoy, fecha, modelo]);
  const ih = l.length - 1 - plan.dias.length, i = sel ?? l.length - 1, act = l[i], IZ = 34, CAB = 40, A1 = 170, A2 = 74, paso = (w - IZ - 8) / (l.length - 1), X = (k: number) => IZ + k * paso, v = l.map((x) => x.punta), p = [5, 10, 20, 25, 50].find((x) => (Math.max(...v) - Math.min(...v)) / x <= 4) ?? 100, lo = Math.floor(Math.min(...v) / p) * p, hi = Math.ceil((Math.max(...v) + p * 0.1) / p) * p, Y = (x: number) => CAB + A1 - ((x - lo) / (hi - lo)) * A1, y0 = CAB + A1 + 44 + A2, mc = Math.max(50, ...l.map((x) => x.carga)), H = y0 + 24;
  const vs = suaviza(v), ex = extremos(vs, Math.max(3, (Math.max(...vs) - Math.min(...vs)) * 0.25)).map((e) => { let i = e.i; for (let k = Math.max(0, e.i - 4); k <= Math.min(v.length - 1, e.i + 4); k++) if (e.pico ? v[k] > v[i] : v[k] < v[i]) i = k; return { ...e, i }; }).filter((e) => e.i > 3 && e.i < l.length - 5), tr = (a: number, b: number) => l.slice(a, b + 1).map((x, k) => `${k ? 'L' : 'M'}${X(a + k).toFixed(1)},${Y(x.punta).toFixed(1)}`).join('');
  const pon = (k: number) => setSel(Math.max(0, Math.min(l.length - 1, k))), mover = (e: PointerEvent<SVGSVGElement>) => { const q = e.currentTarget.getBoundingClientRect(); pon(Math.round((e.clientX - q.left - IZ) / paso)); }, tecla = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); pon(i + d); } };
  const px = paso * 30.4, cada = px > 40 ? 1 : px > 14 ? 3 : 6, rot = l.flatMap((x, k) => { const [, m, d] = x.dia.split('-').map(Number); return d === 1 && (m - 1) % cada === 0 && X(k) > IZ + 12 && X(k) < w - 20 ? [{ k, t: f(x.dia, { month: 'short' }) }] : []; }), dice = `${T.punta} ${ent(act.punta)}. ${act.tipo === 'pico' ? T.esePico : act.tipo === 'hecho' ? T.cargaDe(ent(act.carga)) : `${T.tipo[act.tipo]}${act.carga ? `, ${T.cargaDe(ent(act.carga)).toLowerCase()}` : ''}`}`;
  return <><div className="mc-dia"><b>{f(act.dia, { weekday: 'long', day: 'numeric', month: 'long' })}</b><span>{dice}</span></div><div ref={ref} className="lienzo">{w > 0 && <svg width={w} height={H} role="slider" tabIndex={0} aria-label={T.grafico} aria-valuemin={1} aria-valuemax={l.length} aria-valuenow={i + 1} aria-valuetext={`${act.dia}. ${dice}`} onKeyDown={tecla} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }}>
    <text x={0} y={16} className="mc-n">{T.punta}</text>{Array.from({ length: Math.round((hi - lo) / p) + 1 }, (_, k) => lo + k * p).map((q) => <g key={q}><line x1={IZ} x2={w} y1={Y(q)} y2={Y(q)} className="g-reja" /><text x={0} y={Y(q) + 4} className="eje">{ent(q)}</text></g>)}
    {l.map((x, k) => x.carga > 0 && <rect key={x.dia} x={X(k) - Math.max(1, paso * 0.72) / 2} y={y0 - (x.carga / mc) * A2} width={Math.max(1, paso * 0.72)} height={(x.carga / mc) * A2} className="pi-b" data-t={x.tipo} />)}<text x={0} y={y0 - A2 - 8} className="mc-n">{T.cargaDia}</text><line x1={IZ} x2={w} y1={y0} y2={y0} className="cu-cero" />
    <path d={tr(0, ih)} className="pi-l" /><path d={tr(ih, l.length - 1)} className="pi-l plan" /><line x1={X(ih)} x2={X(ih)} y1={CAB - 6} y2={y0} className="pi-h" /><text x={X(ih) - 5} y={CAB + 4} textAnchor="end" className="eje">{T.hoyEje}</text>
    {ex.map((e) => <g key={e.i}><circle cx={X(e.i)} cy={Y(v[e.i])} r={4} className={e.pico ? 'pi-p' : 'pi-v'} />{w > 500 && <text x={X(e.i)} y={Y(v[e.i]) + (e.pico ? -9 : 19)} textAnchor="middle" className="pi-e">{e.pico ? T.pico : T.valle}</text>}</g>)}
    <line x1={X(i)} x2={X(i)} y1={CAB - 6} y2={y0} className="cu-c" /><circle cx={X(l.length - 1)} cy={Y(v[l.length - 1])} r={7} className="pi-m" /><text x={w} y={Y(v[l.length - 1]) - 13} textAnchor="end" className="pi-mt">{corta(fecha)}</text>{i < l.length - 1 && <circle cx={X(i)} cy={Y(act.punta)} r={5} className="cu-p fresc" />}
    {rot.map((r) => <text key={r.k} x={X(r.k)} y={H - 4} textAnchor="middle" className="eje">{r.t}</text>)}</svg>}</div>
    <p className="fr-ley pi-ley">{(['test', 'calidad', 'largo', 'fondo', 'suave'] as const).map((k) => <span key={k}><i data-t={k} />{T.tipo[k]}</span>)}<span><i data-t="hecho" />{T.yaHecho}</span></p></>;
}
/** En un evento: apuntar el pico a su fecha. */
export function PonPico({ ev, c, onListo }: { ev: Evento; c: Cargas; onListo: () => void }) {
  const p = c.yo?.pico, faltan = diasHasta(ev.fecha); if (faltan < 3 || !c.yo || historia(c.cs, hoyIso()).length < 14) return null;
  if (p?.fecha === ev.fecha) return <p className="pi-ev">{T.yaApunta} <Link to="/">{T.verPlan}</Link></p>;
  return <div className="acciones izq"><button className="b sec" onClick={async () => { await guardarPico({ fecha: ev.fecha, evento: ev.id, libres: p?.libres ?? [], horas: p?.horas ?? null }); onListo(); }}>{p && p.fecha > hoyIso() ? T.mueve(corta(p.fecha)) : T.apunta}</button></div>;
}

const NO = 'tudons-no-tests', noTests = (): string[] => { try { return JSON.parse(localStorage.getItem(NO) ?? '[]'); } catch { return []; } };
/** Pregunta por las salidas que parecen un test. Solo cuenta lo que se confirma: un buen día no siempre es un día a tope. */
function Dudas({ c, dias, titulo }: { c: Cargas; dias: number; titulo?: boolean }) {
  const [no, setNo] = useState(noTests), tests = c.yo?.tests ?? [], l = useMemo(() => dudosas(c.ss ?? [], new Set([...no, ...tests.map((x) => x.id)]), Date.now(), dias).filter(({ s }) => !tests.some((x) => x.dia === diaLocal(s.inicio))).slice(0, titulo ? 1 : 6), [c.ss, no, tests, dias, titulo]);
  if (!l.length) return titulo ? null : <p className="ayuda">{T.sinDudas}</p>; const niega = (id: string) => { const n = [...no, id].slice(-200); setNo(n); try { localStorage.setItem(NO, JSON.stringify(n)); } catch { /* sin espacio */ } };
  return <ul className="pi-q">{l.map(({ s, w }) => { const dia = diaLocal(s.inicio); return <li key={s.id}><p><Link to={`/salida/${s.id}`}>{f(dia, { weekday: 'long', day: 'numeric', month: 'long', ...(titulo ? {} : { year: 'numeric' }) })}</Link>: {T.duda(ent(w))}</p><div className="acciones izq"><button className="b sec" onClick={async () => { await guardarTest({ dia, w, id: s.id }); c.cargar(); }}>{titulo ? T.fueTest(ent(w * 0.95)) : T.fueTope}</button><button className="b texto" onClick={() => niega(s.id)}>{T.noTest}</button></div></li>; })}</ul>;
}
function Tests({ c, sabe }: { c: Cargas; sabe: Aprendido }) {
  const l = [...(c.yo?.tests ?? [])].reverse(), falta = MIN_TESTS - sabe.n;
  return <><h3>{T.tests}</h3><p>{falta > 0 ? T.faltanTests(sabe.n, falta) : sabe.vatios ? T.aprendido(sabe.n, ent(sabe.modelo.t1), ent(sabe.modelo.t2)) : T.noSigue(sabe.n)}</p>
    {l.length > 0 && <div className="rueda"><table className="tabla"><thead><tr>{T.colT.map((x) => <th key={x} scope="col">{x}</th>)}</tr></thead><tbody>{l.map((x) => <tr key={x.id}><td><Link to={`/salida/${x.id}`}>{f(x.dia, { day: 'numeric', month: 'short', year: 'numeric' })}</Link></td><td>{ent(x.w)} W</td><td>{ent(x.w * 0.95)} W</td><td><button className="b texto" onClick={async () => { await quitarTest(x.id); c.cargar(); }}>{T.quitaT}</button></td></tr>)}</tbody></table></div>}
    <details className="ver-t"><summary>{T.pasados}</summary><p className="ayuda">{T.pasadosTx}</p><Dudas c={c} dias={365} /></details></>;
}
