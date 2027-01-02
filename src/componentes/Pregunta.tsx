import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type MutableRefObject, type TouchEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { OfreceAviso } from './AvisoNoche';
import { texto, type Cargas } from './Forma';
import { Icono, Marca } from './Iconos';
import { useReceta } from './IndiceTudons';
import { usePlan } from './PicoForma';
import { t } from '../i18n/es';
import { fraseHace, fraseTiempo, nombreDia, responde, saluda, type Apunte, type Datos, type Respuesta } from '../lib/consulta';
import { hanLlegado } from '../lib/cambios';
import { tiempoEvento, traeClima, type Clima } from '../lib/clima';
import { limiteViento, molestia, type Comentario } from '../lib/comentarios';
import { comentarEvento, guardarEvento, leerEvento, leerEventos, quitarComentarioEvento } from '../lib/eventos';
import { forma } from '../lib/forma';
import { curva } from '../lib/forma42';
import { conSigno, diaLocal, diasHasta, fechaCorta, hoyIso, km1 } from '../lib/formato';
import { recomienda } from '../lib/hoy';
import { cuenta, hayIA, lee, type Hay } from '../lib/ia';
import { indices } from '../lib/indiceTudons';
import { escucha, HAY_OIDO } from '../lib/oido';
import type { Simula } from '../lib/planes';
import { comentarSalida, guardarPico, leerCiclista, quitarComentarioSalida } from '../lib/salidas';
import { guardarTension, medidas, tramo } from '../lib/tension';
import { esNoche, marcaVisto, resumeDia, visto } from '../lib/resumenDia';
import { useSesion } from '../lib/sesion';
import type { DatosWhoop } from '../lib/whoop';
const T = t.pregunta;
interface Turno { id: number; q: string; r: Respuesta | null; ia: string | null; fallo?: boolean; /** La propuesta ya se ha aceptado o rechazado. */ cerrada?: boolean; /** El comentario guardado. */ g?: { a: Apunte; t: number; como: 'ok' | 'quitado' | 'mal' } }
/** La charla dura lo que la app abierta: no se guarda en ningún sitio. */
let charla: Turno[] = [], n = 0;
function useDatos(w: DatosWhoop | null | undefined, c: Cargas): (Datos & { limite: number }) | null {
  const { uid, cargando } = useSesion(), p = usePlan(c, w), q = useReceta(), { ss, cs } = c, listo = !!ss && !!p.evs && !cargando && (!uid || (w !== undefined && q !== undefined));
  return useMemo(() => {
    if (!listo) return null; const hoy = hoyIso(), ahora = Date.now(), u = curva(cs, hoy), fr = u.length >= 14 ? u[u.length - 1].frescura : null, f = forma(cs, w, ahora, fr), ev = p.evs![0], dolor = molestia(ss!, p.todos, ahora);
    return { ss: ss!, cs, evs: p.evs!, hoy, ahora, nivel: f?.nivel ?? null, senales: [...(f?.senales ?? [])].sort((a, b) => Number(b.mal) - Number(a.mal)).map((s) => ({ mal: s.mal, x: texto(s) })), idx: w && q ? indices(cs, w, hoy, ahora, q, 8) : [], toca: f ? recomienda({ cs, w, nivel: f.nivel, plan: p.hoyPlan, faltan: ev ? diasHasta(ev.fecha) : null, ahora }) : null, plan: p.plan?.dias ?? null, pico: p.pico?.evento, w, tocaba: (() => { const h0 = new Date(`${hoy}T00:00`).getTime(), cs0 = cs.filter((x) => x.t < h0), u0 = curva(cs0, hoy), f0 = forma(cs0, w, ahora, u0.length >= 14 ? u0[u0.length - 1].frescura : null); return f0 ? recomienda({ cs: cs0, w, nivel: f0.nivel, plan: p.hoyPlan, faltan: p.todos.some((e) => !e.ejemplo && e.fecha === hoy) ? 0 : ev ? diasHasta(ev.fecha) : null, ahora }) : null; })(), dolor, molestia: dolor ? Math.round((Date.parse(`${hoy}T00:00Z`) - Date.parse(`${diaLocal(dolor.t / 1000)}T00:00Z`)) / 864e5) : null, limite: limiteViento(p.todos) };
  }, [listo, ss, cs, w, q, p.todos, p.evs, p.plan, p.hoyPlan]); // eslint-disable-line react-hooks/exhaustive-deps
}
const guarda = async (a: Apunte, k: number) => { const c: Comentario = { t: k, x: a.x, ...(Object.keys(a.s).length ? { s: a.s } : {}) }; await (a.tipo === 'salida' ? comentarSalida(a.id, c) : comentarEvento(a.id, c)); hanLlegado(); };
interface Mano { mueve(subido: number): void; suelta(subido: number, rapidez: number): void }
/** La pestaña que asoma encima del menú: se estira hacia arriba siguiendo al dedo, o se toca. */
export function Preguntame({ w, c }: { w: DatosWhoop | null | undefined; c: Cargas }) {
  const [abierta, setAbierta] = useState<'toque' | 'dedo' | null>(null), mano = useRef<Mano | null>(null), y0 = useRef<number | null>(null), t0 = useRef(0), va = useRef(false), [q, setQ] = useSearchParams(), pide = q.get('resumen'), lista = esNoche(Date.now()) && !visto(hoyIso()), nombre = lista ? t.resumenDia.abre : T.abre;
  useEffect(() => { if (!pide) return; setQ({}, { replace: true }); setAbierta((x) => x ?? 'toque'); }, [pide]); // eslint-disable-line react-hooks/exhaustive-deps
  const baja = (e: TouchEvent) => { y0.current = e.touches[0].clientY; t0.current = e.timeStamp; va.current = false; }, mueve = (e: TouchEvent) => { if (y0.current === null) return; const s = y0.current - e.touches[0].clientY; if (!va.current && s > 8) { va.current = true; setAbierta('dedo'); } if (va.current) mano.current?.mueve(s); }, suelta = (e: TouchEvent) => { const y = y0.current; y0.current = null; if (!va.current || y === null) return; if (e.cancelable) e.preventDefault(); const s = y - e.changedTouches[0].clientY; if (mano.current) mano.current.suelta(s, s / Math.max(1, e.timeStamp - t0.current)); else setAbierta('toque'); };
  return <><button type="button" className="pre-b" title={nombre} data-lista={lista || undefined} onClick={() => setAbierta((x) => x ?? 'toque')} onTouchStart={baja} onTouchMove={mueve} onTouchEnd={suelta} onTouchCancel={suelta}><i aria-hidden="true" /><Marca /><span>{nombre}</span></button>{abierta && <Charla w={w} c={c} modo={abierta} mano={mano} onCerrar={() => setAbierta(null)} />}</>;
}
/** La charla, encima de la portada. Empieza Tudons, con lo que hoy se sale de lo habitual. */
function Charla({ w, c, modo, mano, onCerrar: quita }: { w: DatosWhoop | null | undefined; c: Cargas; modo: 'toque' | 'dedo'; mano: MutableRefObject<Mano | null>; onCerrar: () => void }) {
  const d0 = useDatos(w, c), [clima, setClima] = useState<Clima | null | undefined>(), d = useMemo(() => (d0 && clima !== undefined ? { ...d0, clima: clima && { ...clima, limite: d0.limite } } : null), [d0, clima]), [ts, setTs] = useState(charla), [txt, setTxt] = useState(''), [hay, setHay] = useState<Hay | null>(null), ocupa = ts.some((x) => x.ia === null), caja = useRef<HTMLDivElement>(null), fin = useRef<HTMLLIElement>(null), dlg = useRef<HTMLDialogElement>(null), campo = useRef<HTMLTextAreaElement>(null), tira = useRef<{ y: number; t: number } | null>(null), ya = useRef(n), pon = (l: Turno[]) => { charla = l; setTs(l); };
  // `--y` es lo que le falta a la hoja para estar arriba del todo. Mientras la lleva el dedo, sin transición.
  const lleva = (px: number) => { const x = dlg.current; if (!x) return; x.toggleAttribute('data-dedo', true); x.style.setProperty('--y', `${Math.max(0, px)}px`); }, deja = (abre: boolean) => { const x = dlg.current; if (!x) return; x.toggleAttribute('data-dedo', false); x.style.setProperty('--y', abre ? '0px' : '110%'); x.toggleAttribute('data-sale', !abre); if (!abre) setTimeout(quita, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260); }, onCerrar = () => deja(false);
  useLayoutEffect(() => { const alto = () => dlg.current?.offsetHeight ?? 0; mano.current = { mueve: (s) => lleva(alto() - s), suelta: (s, v) => deja(s > alto() * 0.3 || (s > 24 && v > 0.25)) }; if (modo === 'toque') { const k = requestAnimationFrame(() => requestAnimationFrame(() => deja(true))); return () => { cancelAnimationFrame(k); mano.current = null; }; } return () => { mano.current = null; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { hayIA().then(setHay); const x = dlg.current!; if (!x.open) x.showModal(); x.focus({ preventScroll: true });
    // Con el teclado del iPhone fuera, la hoja se queda justo encima.
    const v = visualViewport, f = () => { if (!v) return; x.style.setProperty('--alto', `${v.height}px`); x.style.setProperty('--sube', `${Math.max(0, innerHeight - v.height - v.offsetTop)}px`); x.toggleAttribute('data-teclado', innerHeight - v.height > 120); }; f(); v?.addEventListener('resize', f); v?.addEventListener('scroll', f); return () => { v?.removeEventListener('resize', f); v?.removeEventListener('scroll', f); x.close(); }; }, []);
  // El tiempo se espera un poco; si tarda, se empieza sin él y se usa cuando llegue.
  const lugares = d0?.evs.slice(0, 2).map((e) => `${e.id}${e.mod ?? ''}`).join(); useEffect(() => { if (!d0) return; let vivo = true; const k = setTimeout(() => { if (vivo) setClima((x) => x ?? null); }, 2500); traeClima(d0.ss, d0.evs, Date.now()).then((x) => { if (vivo) setClima(x); }, () => { if (vivo) setClima((x) => x ?? null); }); return () => { vivo = false; clearTimeout(k); }; }, [!d0, d0?.ss, lugares]); // eslint-disable-line react-hooks/exhaustive-deps
  // De noche, lo primero es el resumen del día. Si la charla venía de antes, se añade al final, una vez.
  const empieza = (x: Datos): Respuesta => (esNoche(x.ahora) ? { ...resumeDia(x), contexto: '' } : saluda(x));
  useEffect(() => { if (!d?.ss.length) return; if (!charla.length) pon([{ id: ++n, q: '', r: empieza(d), ia: '' }]); else if (esNoche(d.ahora) && !visto(d.hoy) && !ocupa) pon([...charla, { id: ++n, q: '', r: empieza(d), ia: '' }]); if (esNoche(d.ahora)) marcaVisto(d.hoy); }, [d]);
  const ult = ts[ts.length - 1]; useEffect(() => { const e = caja.current, q = fin.current; if (e && q && ts.length > 1) e.scrollTo({ top: q.offsetTop - 12, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, [ult?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const pregunta = async (x: string) => {
    const q = x.trim(); if (!q || !d || ocupa) return; setTxt(''); const id = ++n, antes = charla, prev = [...antes].reverse().find((y) => y.r?.plan.length)?.r?.plan ?? [], espera = antes[antes.length - 1]?.r?.espera; let r = responde(q, d, prev, undefined, espera); const fija = ['alarma', 'malito', 'secreto', 'mover', 'apunte', 'recuerdo', 'tension', 'resumen'].includes(r.tema);
    const gt = Date.now(), g = r.apunte ? { a: r.apunte, t: gt, como: 'ok' as const } : undefined; if (r.apunte) guarda(r.apunte, gt).catch(() => pon(charla.map((z) => (z.id === id ? { ...z, g: { a: r.apunte!, t: gt, como: 'mal' } } : z))));
    if (hay !== 'si' || fija) return pon([...antes, { id, q, r, ia: '', g }]);
    pon([...antes, { id, q, r: null, ia: null, g }]); const queda = (y: Partial<Turno>) => { if (charla.some((z) => z.id === id)) pon(charla.map((z) => (z.id === id ? { ...z, ...y } : z))); };
    if (r.tema === 'otro') { const l = await lee(q, d.hoy); if (l.length) r = responde(q, d, prev, l); }
    const y = await cuenta(q, r, antes.filter((z) => z.r).map((z) => ({ q: z.q, r: z.ia || z.r!.parrafos.join(' ') }))); queda({ r, ia: y ?? '', fallo: y === null });
  };
  const olvida = async (x: Turno) => { const { a, t: k } = x.g!; try { await (a.tipo === 'salida' ? quitarComentarioSalida(a.id, k) : quitarComentarioEvento(a.id, k)); hanLlegado(); pon(charla.map((z) => (z.id === x.id ? { ...z, g: { ...z.g!, como: 'quitado' } } : z))); } catch { /* sigue guardado */ } };
  const valora = !!useSesion().plan.siempre, apunta = async (x: Turno, de: 'whoop' | 'brazo' | null) => {
    const v = x.r!.tension!, y = `${v.s}/${v.d}`, dice = (parrafos: string[]) => pon([...charla.map((z) => (z.id === x.id ? { ...z, cerrada: true } : z)), { id: ++n, q: de ? t.tension.de[de] : t.tension.no, r: { tema: 'tension', parrafos, plan: [], sim: null, contexto: '' }, ia: '' }]);
    if (!de) return dice([T.mover.nada]); try { const z = await guardarTension({ dia: hoyIso(), ...v, de }), n2 = medidas(z).length; c.cargar(); const q = t.tension.que[tramo(z)]; dice([t.tension.hecho(y), ...(n2 > 1 ? [t.tension.van(n2, `${z.s}/${z.d}`)] : []), ...(valora ? [`${q[0]}. ${q[1]}`, t.tension.fuente] : [t.tension.notaNeutra])]); } catch { dice([t.tension.fallo]); }
  };
  /** Solo aquí se cambia un evento, y solo porque la persona ha pulsado. */
  const resuelve = async (x: Turno, si: boolean) => {
    const a = x.r!.accion!, M = T.mover, cierra = () => pon(charla.map((z) => (z.id === x.id ? { ...z, cerrada: true } : z))), dice = (parrafos: string[], bien = false) => pon([...charla, { id: ++n, q: si ? M.si : M.no, r: { tema: 'mover', parrafos, plan: [], sim: null, contexto: '', ...(bien ? { evento: { id: a.id, nombre: a.nombre } } : {}) }, ia: '' }]); if (!si) { cierra(); return dice([M.nada]); }
    try {
      const e = await leerEvento(a.id); if (!e) throw new Error('sin-evento'); await guardarEvento({ ...e, fecha: a.fecha, salida: a.salida }); const yo = a.pico && a.fecha !== e.fecha ? await leerCiclista() : null, p = yo?.pico, conPico = !!p && p.evento === a.id, porViento = a.apunte?.s.k?.includes('viento') ? tiempoEvento(d?.clima, e, Date.now())?.viento : undefined; if (a.apunte) await comentarEvento(a.id, { t: Date.now(), x: a.apunte.x, s: { ...a.apunte.s, ...(porViento ? { v: Math.round(porViento) } : {}) } }); const lim = porViento ? limiteViento(await leerEventos()) : 40; if (conPico) await guardarPico({ ...p, fecha: a.fecha });
      hanLlegado(); cierra(); dice([[M.hecho(a.nombre, new Intl.DateTimeFormat(t.local, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${a.fecha}T12:00Z`)), a.salida), conPico && M.pico, e.nube && M.directo, a.apunte && T.apunte.en(a.nombre, fechaCorta(a.fecha)), lim < 40 && T.apunte.viento(String(lim))].filter(Boolean).join(' ')], true);
    } catch { dice([M.fallo]); }
  };
  const [oye, setOye] = useState(false), [malO, setMalO] = useState(''), para = useRef<(() => void) | null>(null), dentro = useRef(true), manda1 = useRef(pregunta); manda1.current = pregunta; useEffect(() => { dentro.current = true; return () => { dentro.current = false; para.current?.(); }; }, []);
  /** Al callarse se cierra el micrófono y se envía lo dicho. Si se cierra la hoja, no se envía nada. */
  const micro = () => {
    if (oye) return para.current?.(); const antes = txt.trim(); setMalO(''); setOye(true);
    para.current = escucha({ texto: (x) => setTxt(`${antes ? `${antes} ` : ''}${x}`.slice(0, 500)), fin: (x, e, a) => { para.current = null; if (!dentro.current) return; setOye(false); if (e) setMalO(`${T.oido.mal[e]}${a ? ` (${a})` : ''}`); else manda1.current(`${antes ? `${antes} ` : ''}${x}`.slice(0, 500)); } }, (d?.evs ?? []).map((e) => e.nombre));
  };
  const manda = (e: FormEvent) => { e.preventDefault(); if (!oye) pregunta(txt); };
  return <dialog ref={dlg} className="charla" tabIndex={-1} aria-labelledby="charla-t" onCancel={(e) => { e.preventDefault(); onCerrar(); }} onPointerDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}><div className="ch">
    <header onTouchStart={(e) => { tira.current = { y: e.touches[0].clientY, t: e.timeStamp }; }} onTouchMove={(e) => { if (tira.current) { const b = e.touches[0].clientY - tira.current.y; if (b > 4) lleva(b); } }} onTouchEnd={(e) => { const q = tira.current; tira.current = null; if (!q) return; const b = e.changedTouches[0].clientY - q.y; if (b > 4) deja(!(b > dlg.current!.offsetHeight * 0.25 || (b > 24 && b / Math.max(1, e.timeStamp - q.t) > 0.25))); }}><i aria-hidden="true" /><h2 id="charla-t"><Marca />{T.titulo}</h2>{ts.length > 1 && <button type="button" className="ch-n" onClick={() => pon(d ? [{ id: ++n, q: '', r: empieza(d), ia: '' }] : [])}>{T.borra}</button>}<button type="button" className="ch-x" aria-label={T.cerrar} onClick={onCerrar}><Icono d="M6 6l12 12M18 6L6 18" /></button></header>
    <div className="ch-c" ref={caja}>{!d ? <p className="ayuda" role="status">{T.cargando}</p> : !d.ss.length ? <p>{T.vacia}</p> : <>
      <ol className="pre-l" aria-live="polite">{ts.map((x, i) => <li key={x.id} ref={i === ts.length - 1 ? fin : undefined}>{x.q && <p className="pre-q"><span className="oculto">{T.tu}: </span>{x.q}</p>}<Dice x={x} hoy={d.hoy} nuevo={x.id > ya.current} onElige={(si) => resuelve(x, si)} onQuita={() => olvida(x)} onTension={(de) => apunta(x, de)} /></li>)}</ol>
      {ts.length < 2 && <ul className="pre-i">{T.ideas.map((x) => <li key={x}><button type="button" onClick={() => pregunta(x)}>{x}</button></li>)}</ul>}
      {hay && <p className="ayuda ch-p">{hay === 'si' ? T.conIA : hay === 'web' ? T.sinIA : T.por[hay]} {T.nota}{HAY_OIDO && ` ${hay === 'web' ? T.oido.web : T.oido.app}`}</p>}</>}</div>
    {!!d?.ss.length && <form className="ch-f" onSubmit={manda}>{malO && <p className="error" role="alert">{malO}</p>}<div className="ch-t" data-oye={oye || undefined}><textarea ref={campo} readOnly={oye} rows={1} maxLength={500} value={txt} placeholder={oye ? T.oido.oigo : T.pista} aria-label={T.escribe} enterKeyHint="send" onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!oye) pregunta(txt); } }} />{HAY_OIDO && <button type="button" className="ch-m" aria-label={oye ? T.oido.para : T.oido.habla} aria-pressed={oye} disabled={ocupa} onClick={micro} onTouchEnd={(e) => { if (!ocupa && e.cancelable) { e.preventDefault(); micro(); } }}><Icono d={oye ? 'M8 8h8v8H8z' : 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6'} /></button>}</div>
      <button className="ch-e" aria-label={T.enviar} disabled={ocupa || oye || !txt.trim()} onTouchEnd={(e) => { if (txt.trim() && !oye && e.cancelable) { e.preventDefault(); pregunta(txt); } }}><Icono d="M12 19V5M5 12l7-7 7 7" /></button></form>}</div></dialog>;
}
/** El texto sale palabra a palabra, solo la primera vez. Está entero desde el principio, para VoiceOver. */
function Sale({ x, desde, nuevo, cifras }: { x: string; desde: number; nuevo: boolean; /** Las cifras, en negrita. */ cifras?: boolean }) { const f = (w: string) => (cifras && /\d/.test(w) ? <b>{w}</b> : w); return <p>{nuevo ? x.split(' ').map((w, i) => <span key={i} className="sale" style={{ animationDelay: `${(desde + i) * 38}ms` }}>{f(w)} </span>) : cifras ? x.split(' ').map((w, i) => <span key={i}>{f(w)} </span>) : x}</p>; }
function Dice({ x, hoy, nuevo, onElige, onQuita, onTension }: { onTension: (de: 'whoop' | 'brazo' | null) => void; x: Turno; hoy: string; nuevo: boolean; onElige: (si: boolean) => void; onQuita: () => void }) {
  const { r, ia } = x, calc = !ia; return <div className="pre-r"><span className="oculto">{T.yo}: </span>
    {ia === null ? <p className="pre-p" role="status"><Marca />{T.piensa}</p> : <>{x.fallo && <p className="ayuda">{r!.tema === 'otro' ? T.falloSolo : T.fallo}</p>}{(calc ? (x.fallo && r!.tema === 'otro' ? [] : r!.parrafos) : ia.split(/\n+/)).map((p, i, l) => <Sale key={i} x={p} nuevo={nuevo} cifras={r!.tema === 'resumen'} desde={l.slice(0, i).join(' ').split(' ').length} />)}</>}
    {r?.sim && <Plan s={r.sim} hoy={hoy} dichos={new Set(r.plan.map((y) => y.dia))} />}{ia !== null && x.g && <p className="pre-g" role="status">{x.g.como === 'mal' ? T.apunte.fallo : x.g.como === 'quitado' ? T.apunte.quitado : <><span>{r!.tema === 'apunte' ? T.apunte.ver : T.apunte.guardado} <Link to={`/${x.g.a.tipo}/${x.g.a.id}`}>{x.g.a.nombre}</Link></span><button type="button" onClick={onQuita}>{T.apunte.quitar}</button></>}</p>}{r?.tension && !x.cerrada && <div className="pre-m">{(['whoop', 'brazo'] as const).map((k) => <button type="button" className="b" key={k} onClick={() => onTension(k)}>{t.tension.de[k]}</button>)}<button type="button" className="b sec" onClick={() => onTension(null)}>{t.tension.no}</button></div>}{r?.accion && !x.cerrada && <div className="pre-m"><button type="button" className="b" onClick={() => onElige(true)}>{T.mover.si}</button><button type="button" className="b sec" onClick={() => onElige(false)}>{T.mover.no}</button></div>}{r?.tema === 'resumen' && <OfreceAviso />}{ia !== null && r?.salida && <Link to={`/salida/${r.salida.id}`}>{r.salida.nombre}</Link>}{ia !== null && r?.evento && <Link to={`/evento/${r.evento.id}`}>{r.evento.nombre}</Link>}</div>;
}
/** El plan, día a día, con las cifras de Tudons. */
function Plan({ s, hoy, dichos }: { s: Simula; hoy: string; /** Los días de los que ha hablado. */ dichos: Set<string> }) {
  const l = s.dias.filter((x) => x.hace.length || dichos.has(x.dia));
  return <section className="pre-d"><h2>{T.plan}</h2><ol>{l.map((x) => <li key={x.dia} data-v={x.v}><div><h3>{nombreDia(x.dia, hoy)}</h3><b>{T.v[x.v]}</b></div>{x.hace.length ? x.hace.map((h, i) => <p key={i}>{fraseHace(h)}.</p>) : <p>{T.descansas}.</p>}<small>{x.duerme !== undefined && `${T.duerme(km1(x.duerme).replace(',0', ''))}. `}{T.amanece(conSigno(x.amanece))}; {T.manT(conSigno(x.manana))}.</small>{x.tiempo && <small>{fraseTiempo(x.tiempo)}</small>}</li>)}</ol></section>;
}
