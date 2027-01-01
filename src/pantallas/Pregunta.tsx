import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { texto, useCargas } from '../componentes/Forma';
import { Marca } from '../componentes/Iconos';
import { useReceta } from '../componentes/IndiceTudons';
import { usePlan } from '../componentes/PicoForma';
import { t } from '../i18n/es';
import { fraseHace, nombreDia, responde, type Datos, type Respuesta } from '../lib/consulta';
import { forma } from '../lib/forma';
import { curva } from '../lib/forma42';
import { conSigno, diasHasta, hoyIso, km1 } from '../lib/formato';
import { recomienda } from '../lib/hoy';
import { cuenta, hayIA, lee, type Hay } from '../lib/ia';
import { indices } from '../lib/indiceTudons';
import type { Simula } from '../lib/planes';
import { useSesion } from '../lib/sesion';
import { useWhoop } from '../lib/whoop';
const T = t.pregunta;
interface Turno { id: number; q: string; r: Respuesta | null; ia: string | null; fallo?: boolean }
/** La charla dura lo que la app abierta: no se guarda en ningún sitio. */
let charla: Turno[] = [], n = 0;
function useDatos(): Datos | null {
  const { uid, cargando } = useSesion(), w = useWhoop(), c = useCargas(), p = usePlan(c, w), q = useReceta(), { ss, cs } = c, listo = !!ss && !!p.evs && !cargando && (!uid || (w !== undefined && q !== undefined));
  return useMemo(() => {
    if (!listo) return null; const hoy = hoyIso(), ahora = Date.now(), u = curva(cs, hoy), fr = u.length >= 14 ? u[u.length - 1].frescura : null, f = forma(cs, w, ahora, fr), ev = p.evs![0];
    return { ss: ss!, cs, evs: p.evs!, hoy, ahora, nivel: f?.nivel ?? null, senales: [...(f?.senales ?? [])].sort((a, b) => Number(b.mal) - Number(a.mal)).map((s) => ({ mal: s.mal, x: texto(s) })), idx: w && q ? indices(cs, w, hoy, ahora, q, 8) : [], toca: f ? recomienda({ cs, w, nivel: f.nivel, plan: p.hoyPlan, faltan: ev ? diasHasta(ev.fecha) : null, ahora }) : null, plan: p.plan?.dias ?? null };
  }, [listo, ss, cs, w, q, p.evs, p.plan, p.hoyPlan]); // eslint-disable-line react-hooks/exhaustive-deps
}
/** Preguntar por uno mismo, o contar lo que se va a hacer. */
export function Pregunta() {
  const d = useDatos(), [ts, setTs] = useState(charla), [txt, setTxt] = useState(''), [hay, setHay] = useState<Hay | null>(null), ocupa = ts.some((x) => x.ia === null), fin = useRef<HTMLLIElement>(null), pon = (l: Turno[]) => { charla = l; setTs(l); };
  useEffect(() => { document.title = `${T.titulo} | ${t.app}`; hayIA().then(setHay); }, []);
  const ult = ts[ts.length - 1]?.id; useEffect(() => { if (ult) fin.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }, [ult]);
  const pregunta = async (x: string) => {
    const q = x.trim(); if (!q || !d || ocupa) return; setTxt(''); const id = ++n, antes = charla, prev = [...antes].reverse().find((y) => y.r)?.r?.plan ?? []; let r = responde(q, d, prev); const fija = ['alarma', 'malito', 'secreto'].includes(r.tema);
    if (hay !== 'si' || fija) return pon([...antes, { id, q, r, ia: '' }]);
    pon([...antes, { id, q, r: null, ia: null }]); const queda = (y: Partial<Turno>) => { if (charla.some((z) => z.id === id)) pon(charla.map((z) => (z.id === id ? { ...z, ...y } : z))); };
    if (r.tema === 'otro') { const l = await lee(q, d.hoy); if (l.length) r = responde(q, d, prev, l); }
    queda({ r }); const y = await cuenta(q, r, antes.filter((z) => z.r).map((z) => ({ q: z.q, r: z.ia || z.r!.parrafos.join(' ') }))); queda({ r, ia: y ?? '', fallo: y === null });
  };
  const manda = (e: FormEvent) => { e.preventDefault(); pregunta(txt); };
  return <main className="hoja estrecha pregunta"><Link className="volver" to="/">{T.volver}</Link><h1>{T.titulo}</h1>{!ts.length && <p className="entradilla">{T.intro}</p>}
    {!d ? <p className="ayuda" role="status">{T.cargando}</p> : !d.ss.length ? <p>{T.vacia}</p> : <>
      {ts.length > 0 && <ol className="pre-l" aria-live="polite">{ts.map((x, i) => <li key={x.id} ref={i === ts.length - 1 ? fin : undefined}><p className="pre-q"><span className="oculto">{T.tu}: </span>{x.q}</p><Dice x={x} hoy={d.hoy} /></li>)}</ol>}
      <form className="pre-f" onSubmit={manda}><label><span>{T.escribe}</span><textarea rows={2} maxLength={500} value={txt} enterKeyHint="send" onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); pregunta(txt); } }} /></label><button className="b" disabled={ocupa || !txt.trim()}>{T.enviar}</button></form>
      <ul className="pre-i">{T.ideas.filter((x) => !ts.some((y) => y.q === x)).map((x) => <li key={x}><button type="button" disabled={ocupa} onClick={() => pregunta(x)}>{x}</button></li>)}</ul></>}
    {ts.length > 0 && <button className="b texto" onClick={() => pon([])}>{T.borra}</button>}
    {hay && <p className="ayuda">{hay === 'si' ? T.conIA : hay === 'web' ? T.sinIA : T.por[hay]} {T.nota}</p>}</main>;
}
function Dice({ x, hoy }: { x: Turno; hoy: string }) {
  const { r, ia } = x, calc = !ia; return <div className="pre-r"><span className="oculto">{T.yo}: </span>
    {ia === null ? <p className="pre-p" role="status"><Marca />{T.piensa}</p> : <>{x.fallo && <p className="ayuda">{r!.tema === 'otro' ? T.falloSolo : T.fallo}</p>}{(calc ? (x.fallo && r!.tema === 'otro' ? [] : r!.parrafos) : ia.split(/\n+/)).map((p, i) => <p key={i}>{p}</p>)}</>}
    {r?.sim && <Plan s={r.sim} hoy={hoy} dichos={new Set(r.plan.map((y) => y.dia))} />}{ia !== null && r?.salida && <Link to={`/salida/${r.salida.id}`}>{r.salida.nombre}</Link>}{ia !== null && r?.evento && <Link to={`/evento/${r.evento.id}`}>{r.evento.nombre}</Link>}</div>;
}
/** El plan, día a día, con las cifras de Tudons. */
function Plan({ s, hoy, dichos }: { s: Simula; hoy: string; /** Los días de los que ha hablado. */ dichos: Set<string> }) {
  const l = s.dias.filter((x) => x.hace.length || dichos.has(x.dia));
  return <section className="pre-d"><h2>{T.plan}</h2><ol>{l.map((x) => <li key={x.dia} data-v={x.v}><div><h3>{nombreDia(x.dia, hoy)}</h3><b>{T.v[x.v]}</b></div>{x.hace.length ? x.hace.map((h, i) => <p key={i}>{fraseHace(h)}.</p>) : <p>{T.descansas}.</p>}<small>{x.duerme !== undefined && `${T.duerme(km1(x.duerme).replace(',0', ''))}. `}{T.amanece(conSigno(x.amanece))}; {T.manT(conSigno(x.manana))}.</small></li>)}</ol></section>;
}
