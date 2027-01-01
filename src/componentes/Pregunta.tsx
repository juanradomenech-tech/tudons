import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { texto, type Cargas } from './Forma';
import { Icono, Marca } from './Iconos';
import { useReceta } from './IndiceTudons';
import { usePlan } from './PicoForma';
import { t } from '../i18n/es';
import { fraseHace, nombreDia, responde, saluda, type Datos, type Respuesta } from '../lib/consulta';
import { forma } from '../lib/forma';
import { curva } from '../lib/forma42';
import { conSigno, diasHasta, hoyIso, km1 } from '../lib/formato';
import { recomienda } from '../lib/hoy';
import { cuenta, hayIA, lee, type Hay } from '../lib/ia';
import { indices } from '../lib/indiceTudons';
import type { Simula } from '../lib/planes';
import { useSesion } from '../lib/sesion';
import type { DatosWhoop } from '../lib/whoop';
const T = t.pregunta;
interface Turno { id: number; q: string; r: Respuesta | null; ia: string | null; fallo?: boolean }
/** La charla dura lo que la app abierta: no se guarda en ningún sitio. */
let charla: Turno[] = [], n = 0;
function useDatos(w: DatosWhoop | null | undefined, c: Cargas): Datos | null {
  const { uid, cargando } = useSesion(), p = usePlan(c, w), q = useReceta(), { ss, cs } = c, listo = !!ss && !!p.evs && !cargando && (!uid || (w !== undefined && q !== undefined));
  return useMemo(() => {
    if (!listo) return null; const hoy = hoyIso(), ahora = Date.now(), u = curva(cs, hoy), fr = u.length >= 14 ? u[u.length - 1].frescura : null, f = forma(cs, w, ahora, fr), ev = p.evs![0];
    return { ss: ss!, cs, evs: p.evs!, hoy, ahora, nivel: f?.nivel ?? null, senales: [...(f?.senales ?? [])].sort((a, b) => Number(b.mal) - Number(a.mal)).map((s) => ({ mal: s.mal, x: texto(s) })), idx: w && q ? indices(cs, w, hoy, ahora, q, 8) : [], toca: f ? recomienda({ cs, w, nivel: f.nivel, plan: p.hoyPlan, faltan: ev ? diasHasta(ev.fecha) : null, ahora }) : null, plan: p.plan?.dias ?? null };
  }, [listo, ss, cs, w, q, p.evs, p.plan, p.hoyPlan]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** La entrada, en la portada. */
export function Preguntame({ w, c }: { w: DatosWhoop | null | undefined; c: Cargas }) {
  const [abierta, setAbierta] = useState(false); return <><button type="button" className="pre-a" onClick={() => setAbierta(true)}><Marca /><span>{T.abre}</span></button>{abierta && <Charla w={w} c={c} onCerrar={() => setAbierta(false)} />}</>;
}
/** La charla, encima de la portada. Empieza Tudons, con lo que hoy se sale de lo habitual. */
function Charla({ w, c, onCerrar }: { w: DatosWhoop | null | undefined; c: Cargas; onCerrar: () => void }) {
  const d = useDatos(w, c), [ts, setTs] = useState(charla), [txt, setTxt] = useState(''), [hay, setHay] = useState<Hay | null>(null), ocupa = ts.some((x) => x.ia === null), caja = useRef<HTMLDivElement>(null), fin = useRef<HTMLLIElement>(null), dlg = useRef<HTMLDialogElement>(null), campo = useRef<HTMLTextAreaElement>(null), tira = useRef<number | null>(null), ya = useRef(n), pon = (l: Turno[]) => { charla = l; setTs(l); };
  useEffect(() => { hayIA().then(setHay); const x = dlg.current!; if (!x.open) x.showModal(); x.focus({ preventScroll: true });
    // Con el teclado del iPhone fuera, la hoja se queda justo encima.
    const v = visualViewport, f = () => { if (!v) return; x.style.setProperty('--alto', `${v.height}px`); x.style.setProperty('--sube', `${Math.max(0, innerHeight - v.height - v.offsetTop)}px`); x.toggleAttribute('data-teclado', innerHeight - v.height > 120); }; f(); v?.addEventListener('resize', f); v?.addEventListener('scroll', f); return () => { v?.removeEventListener('resize', f); v?.removeEventListener('scroll', f); x.close(); }; }, []);
  useEffect(() => { if (d?.ss.length && !charla.length) pon([{ id: ++n, q: '', r: saluda(d), ia: '' }]); }, [d]);
  const ult = ts[ts.length - 1]; useEffect(() => { const e = caja.current, q = fin.current; if (e && q && ts.length > 1) e.scrollTo({ top: q.offsetTop - 12, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, [ult?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const pregunta = async (x: string) => {
    const q = x.trim(); if (!q || !d || ocupa) return; setTxt(''); const id = ++n, antes = charla, prev = [...antes].reverse().find((y) => y.r?.plan.length)?.r?.plan ?? [], espera = antes[antes.length - 1]?.r?.espera; let r = responde(q, d, prev, undefined, espera); const fija = ['alarma', 'malito', 'secreto'].includes(r.tema);
    if (hay !== 'si' || fija) return pon([...antes, { id, q, r, ia: '' }]);
    pon([...antes, { id, q, r: null, ia: null }]); const queda = (y: Partial<Turno>) => { if (charla.some((z) => z.id === id)) pon(charla.map((z) => (z.id === id ? { ...z, ...y } : z))); };
    if (r.tema === 'otro') { const l = await lee(q, d.hoy); if (l.length) r = responde(q, d, prev, l); }
    const y = await cuenta(q, r, antes.filter((z) => z.r).map((z) => ({ q: z.q, r: z.ia || z.r!.parrafos.join(' ') }))); queda({ r, ia: y ?? '', fallo: y === null });
  };
  const manda = (e: FormEvent) => { e.preventDefault(); pregunta(txt); };
  return <dialog ref={dlg} className="charla" tabIndex={-1} aria-labelledby="charla-t" onCancel={(e) => { e.preventDefault(); onCerrar(); }} onPointerDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}><div className="ch">
    <header onTouchStart={(e) => { tira.current = e.touches[0].clientY; }} onTouchEnd={(e) => { if (tira.current !== null && e.changedTouches[0].clientY - tira.current > 60) onCerrar(); tira.current = null; }}><i aria-hidden="true" /><h2 id="charla-t"><Marca />{T.titulo}</h2>{ts.length > 1 && <button type="button" className="ch-n" onClick={() => pon(d ? [{ id: ++n, q: '', r: saluda(d), ia: '' }] : [])}>{T.borra}</button>}<button type="button" className="ch-x" aria-label={T.cerrar} onClick={onCerrar}><Icono d="M6 6l12 12M18 6L6 18" /></button></header>
    <div className="ch-c" ref={caja}>{!d ? <p className="ayuda" role="status">{T.cargando}</p> : !d.ss.length ? <p>{T.vacia}</p> : <>
      <ol className="pre-l" aria-live="polite">{ts.map((x, i) => <li key={x.id} ref={i === ts.length - 1 ? fin : undefined}>{x.q && <p className="pre-q"><span className="oculto">{T.tu}: </span>{x.q}</p>}<Dice x={x} hoy={d.hoy} nuevo={x.id > ya.current} /></li>)}</ol>
      {ts.length < 2 && <ul className="pre-i">{T.ideas.map((x) => <li key={x}><button type="button" onClick={() => pregunta(x)}>{x}</button></li>)}</ul>}
      {hay && <p className="ayuda ch-p">{hay === 'si' ? T.conIA : hay === 'web' ? T.sinIA : T.por[hay]} {T.nota}</p>}</>}</div>
    {!!d?.ss.length && <form className="ch-f" onSubmit={manda}><textarea ref={campo} rows={1} maxLength={500} value={txt} placeholder={T.pista} aria-label={T.escribe} enterKeyHint="send" onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); pregunta(txt); } }} />
      <button className="ch-e" aria-label={T.enviar} disabled={ocupa || !txt.trim()} onTouchEnd={(e) => { if (txt.trim() && e.cancelable) { e.preventDefault(); pregunta(txt); } }}><Icono d="M12 19V5M5 12l7-7 7 7" /></button></form>}</div></dialog>;
}
/** El texto sale palabra a palabra, solo la primera vez. Está entero desde el principio, para VoiceOver. */
function Sale({ x, desde, nuevo }: { x: string; desde: number; nuevo: boolean }) { return <p>{nuevo ? x.split(' ').map((w, i) => <span key={i} className="sale" style={{ animationDelay: `${(desde + i) * 38}ms` }}>{w} </span>) : x}</p>; }
function Dice({ x, hoy, nuevo }: { x: Turno; hoy: string; nuevo: boolean }) {
  const { r, ia } = x, calc = !ia; return <div className="pre-r"><span className="oculto">{T.yo}: </span>
    {ia === null ? <p className="pre-p" role="status"><Marca />{T.piensa}</p> : <>{x.fallo && <p className="ayuda">{r!.tema === 'otro' ? T.falloSolo : T.fallo}</p>}{(calc ? (x.fallo && r!.tema === 'otro' ? [] : r!.parrafos) : ia.split(/\n+/)).map((p, i, l) => <Sale key={i} x={p} nuevo={nuevo} desde={l.slice(0, i).join(' ').split(' ').length} />)}</>}
    {r?.sim && <Plan s={r.sim} hoy={hoy} dichos={new Set(r.plan.map((y) => y.dia))} />}{ia !== null && r?.salida && <Link to={`/salida/${r.salida.id}`}>{r.salida.nombre}</Link>}{ia !== null && r?.evento && <Link to={`/evento/${r.evento.id}`}>{r.evento.nombre}</Link>}</div>;
}
/** El plan, día a día, con las cifras de Tudons. */
function Plan({ s, hoy, dichos }: { s: Simula; hoy: string; /** Los días de los que ha hablado. */ dichos: Set<string> }) {
  const l = s.dias.filter((x) => x.hace.length || dichos.has(x.dia));
  return <section className="pre-d"><h2>{T.plan}</h2><ol>{l.map((x) => <li key={x.dia} data-v={x.v}><div><h3>{nombreDia(x.dia, hoy)}</h3><b>{T.v[x.v]}</b></div>{x.hace.length ? x.hace.map((h, i) => <p key={i}>{fraseHace(h)}.</p>) : <p>{T.descansas}.</p>}<small>{x.duerme !== undefined && `${T.duerme(km1(x.duerme).replace(',0', ''))}. `}{T.amanece(conSigno(x.amanece))}; {T.manT(conSigno(x.manana))}.</small></li>)}</ol></section>;
}
