import { useEffect, useMemo, useState, type PointerEvent, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Dato } from '../componentes/Dato';
import { useCargas } from '../componentes/Forma';
import { Bola, useReceta } from '../componentes/IndiceTudons';
import { TensionDias } from '../componentes/TensionDias';
import { t } from '../i18n/es';
import { cimas, hasta } from '../lib/comparaciones';
import { crono, ent, horasMin, hoyIso, km1 } from '../lib/formato';
import { banda, HABITUAL, indices, PARTES } from '../lib/indiceTudons';
import { anterior, destacado, informe, lema, periodo, periodos, type Hazana, type Informe as Datos } from '../lib/informe';
import { nombreP } from '../lib/nombreP';
import { tramo } from '../lib/tension';
import { useSesion } from '../lib/sesion';
import { diasOrdenados, useWhoop } from '../lib/whoop';
const T = t.informe, f = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`)), dm = (d: string) => f(d, { day: 'numeric', month: 'long' }), mayus = (s: string) => s[0].toUpperCase() + s.slice(1), num = (d: string) => Math.round(Date.parse(`${d}T00:00Z`) / 864e5), h = (m: number) => horasMin(m * 60);

/** Cómo ha ido: el año 2026 y, desde 2027, cada mes, cada trimestre y el año. Se calcula al abrirlo, con los datos de ese momento. */
export function Informe() {
  const { id } = useParams(), hoy = hoyIso(), l = useMemo(() => periodos(hoy), [hoy]), p = id ? periodo(id, hoy) : destacado(hoy), { uid, cargando } = useSesion(), w = useWhoop(), { ss, cs, yo } = useCargas(), q = useReceta();
  const listo = !!ss && !cargando && (!uid || (w !== undefined && q !== undefined));
  const x = useMemo(() => { if (!listo || !p) return null; const ini = w ? diasOrdenados(w).at(-1)?.c?.ini : undefined, desde = Math.max(num(anterior(p).a), ini ? Math.floor(ini / 864e5) : 0), idx = w && q && ini ? indices(cs, w, hoy, Date.now(), q, num(hoy) - desde + 1) : []; return informe({ p, ss: ss!, cs, w, idx, hoy, tension: yo?.tension }); }, [listo, p?.id, ss, cs, w, q, hoy, yo?.tension]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.title = p ? `${T.titulo(nombreP(p))} | ${t.app}` : t.app; }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return <Navigate to="/informe" replace />;
  return <main className="hoja informe"><Link className="volver" to="/">{T.volver}</Link><h1>{T.titulo(nombreP(p))}</h1>
    {l.length > 1 && <nav className="elige inf-p" aria-label={T.periodos}>{l.map((y) => <Link key={y.id} to={`/informe/${y.id}`} replace aria-current={y.id === p.id ? 'page' : undefined}>{nombreP(y, y.a.slice(0, 4) === hoy.slice(0, 4))}</Link>)}</nav>}
    {!listo ? <p className="ayuda" role="status">{T.cargando}</p> : !x ? <p className="ayuda">{T.nada}</p> : <Hoja x={x} />}</main>;
}
function Hoja({ x }: { x: Datos }) {
  const { p, total: o, indice: i, cuerpo: c, forma: fo } = x, ci = hasta(o.km), cu = cimas(o.m), hs = Math.round(o.seg / 3600), dif = x.antes ? Math.round(o.km) - Math.round(x.antes.km) : 0, y = Number(p.a.slice(0, 4));
  const ante = p.tipo === 'anio' ? T.anteAnio(String(y - 1)) : p.tipo === 'mes' ? T.anteMes : T.anteTri;
  return <>
    <p className="inf-lema">{T.lema[lema(x)]}</p>{p.curso && <p className="entradilla">{T.abierto(dm(x.b))}</p>}
    {i && <Indice i={i} p={p} />}
    {o.n > 0 && <section className="bloque"><h2>{T.bici}</h2><dl className="datos"><Dato n={T.km} v={ent(o.km)} u="km" /><Dato n={T.m} v={ent(o.m)} u="m" /><Dato n={T.h} v={hs >= 10 ? ent(hs) : horasMin(o.seg)} u="h" /><Dato n={T.n} v={ent(o.n)} /></dl>
      <div className="inf-t">{ci && <p>{'vueltas' in ci ? T.vueltas(km1(ci.vueltas)) : T.ciudad(ci.ciudad, ent(ci.km))}</p>}{cu && <p>{T[cu.k](km1(cu.v))}</p>}{hs >= 24 && <p>{T.seguido(Math.floor(hs / 24), hs % 24)}</p>}{x.antes && dif !== 0 && <p>{T.frente(ent(Math.abs(dif)), dif > 0, ante)}</p>}</div>
      <Barras x={x} /><div className="inf-t">{x.puertos && <p>{T.puertos(x.puertos.n, ent(x.puertos.n), x.puertos.fuertes ? ent(x.puertos.fuertes) : '')}</p>}{x.dia && <p>{T.dia(T.diasS[x.dia.d], x.dia.pc)}</p>}</div></section>}
    {x.hazanas.length > 0 && <section className="bloque"><h2>{T.hazanas}</h2><ol className="inf-h">{x.hazanas.map((z) => <Una key={z.k} z={z} />)}</ol></section>}
    {fo && <section className="bloque"><h2>{T.forma}</h2><div className="inf-t"><p>{T.formaT(ent(fo.ini), ent(fo.fin), Math.round(fo.fin) - Math.round(fo.ini))} {T.formaM(ent(fo.max), dm(fo.dia))}</p></div></section>}
    {c && <section className="bloque"><h2>{T.cuerpo}</h2><p className="ayuda">{T.cuerpoDesde(dm(c.desde), c.noches)}</p><dl className="datos">{c.sueno !== null && <Dato n={T.sueno} v={h(c.sueno)} u="h" />}{c.larga && <Dato n={`${T.larga}, ${f(c.larga.dia, { day: 'numeric', month: 'short' })}`} v={h(c.larga.v)} u="h" />}{c.vfc && <Dato n={`${T.vfc}, ${f(c.vfc.dia, { day: 'numeric', month: 'short' })}`} v={ent(c.vfc.v)} u="ms" />}{c.pasos > 0 && <Dato n={T.pasos} v={ent(c.pasos)} />}</dl>
      <div className="inf-t">{c.conRec > 0 && <p>{T.verdesQ(c.verdes, c.conRec)}{c.racha > 1 && ` ${T.racha(c.racha)}`}</p>}{x.efecto && <p>{T.efecto(ent(x.efecto.con), ent(x.efecto.sin), x.efecto.con - x.efecto.sin)}</p>}</div></section>}
    {x.tension && <Tension r={x.tension} />}
    {!p.curso && <section className="bloque"><h2>{T.sigue}</h2><div className="inf-t"><p>{p.tipo === 'anio' ? T.sigueT.anio(String(y + 1)) : T.sigueT.otro}</p></div></section>}
    <p className="ayuda inf-nota">{T.nota}</p></>;
}
/** La media de cada aparato, qué significa con siete días o más, y el gráfico. Cuenta más la del tensiómetro. */
function Tension({ r }: { r: NonNullable<Datos['tension']> }) {
  const valora = !!useSesion().plan.siempre, E = t.tension, I = E.inf, m = r.medias.find((q) => q.n >= 7);
  return <section className="bloque inf-ten"><h2>{I.titulo}</h2><dl className="datos">{r.medias.map((q) => <Dato key={q.de} n={I.media(E.de[q.de], q.n)} v={`${q.s}/${q.d}`} u="mmHg" />)}</dl>
    <div className="inf-t"><p>{valora && (m ? I.que[tramo(m)] : I.pocas)}{(r.medias.length > 1 || r.medias[0].n > 1) && ` ${I.alta(`${r.alta.s}/${r.alta.d}`, dm(r.alta.dia))}`}</p></div><TensionDias l={r.dias} semanas={r.semanas} titulo={r.semanas ? I.sem : I.dia} /><p className="ayuda">{valora ? E.fuente : E.notaNeutra}</p></section>;
}
/** El dedo recorre las barras y deja elegida la última; el ratón enseña la que pisa y, al salir, vuelve a la elegida. */
function useRecorre(claves: string[], inicial: string) {
  const [sel, setSel] = useState(inicial), [sobre, setSobre] = useState<string | null>(null), cual = (e: PointerEvent<HTMLElement>) => { const q = e.currentTarget.getBoundingClientRect(); return claves[Math.max(0, Math.min(claves.length - 1, Math.floor(((e.clientX - q.left) / q.width) * claves.length)))]; };
  return { es: sobre ?? sel, setSel, toca: { onPointerDown: (e: PointerEvent<HTMLElement>) => setSel(cual(e)), onPointerMove: (e: PointerEvent<HTMLElement>) => { if (e.pointerType === 'mouse') setSobre(cual(e)); else if (e.buttons) setSel(cual(e)); }, onPointerLeave: () => setSobre(null) } };
}
/** La media del periodo en la bola, y debajo sus días (o sus semanas, si son muchos). */
function Indice({ i, p }: { i: NonNullable<Datos['indice']>; p: Datos['p'] }) {
  const v = i.partes, cu = (['corazon', 'recuperacion', 'constantes'] as const).flatMap((k) => (v[k] ? [v[k]!] : [])), sem = i.dias.length > 45, g = new Map<string, number[]>(); for (const d of i.dias) { const n = num(d.dia), k = sem ? new Date((n - ((new Date(n * 864e5).getUTCDay() + 6) % 7)) * 864e5).toISOString().slice(0, 10) : d.dia; g.set(k, [...(g.get(k) ?? []), d.v]); }
  const l = [...g].map(([dia, q]) => ({ dia, v: Math.round(q.reduce((a, b) => a + b, 0) / q.length) })), or = PARTES.filter((k) => v[k] !== undefined).sort((a, b) => v[b]! - v[a]!), a = or[0], z = or[or.length - 1], { es, setSel, toca } = useRecorre(l.map((d) => d.dia), l[l.length - 1].dia), s = l.find((d) => d.dia === es) ?? l[l.length - 1];
  return <section className="itu"><h2>{T.indice}</h2><div className="itu-c inf-i"><Bola v={i.media} capas={{ carga: v.carga, sueno: v.sueno, ...(cu.length ? { cuerpo: cu.reduce((q, b) => q + b, 0) / cu.length } : {}) }} />
    <div className="itu-n"><span className="fecha">{T.media}</span><strong className="oculto">{i.media}<small>/100</small></strong><b>{t.indiceT.b[banda(i.media)]}</b><p>{num(i.desde) - num(p.a) > 3 ? T.desde(dm(i.desde), i.n) : T.dias(i.n)}</p>{i.antes !== null && <p>{T.antes(i.media - i.antes)}</p>}</div>
    <dl className="inf-dos"><div><dt>{T.mejor}</dt><dd>{i.mejor.v}</dd><dd className="d">{mayus(f(i.mejor.dia, { weekday: 'long', day: 'numeric', month: 'long' }))}</dd></div><div><dt>{T.peor}</dt><dd>{i.peor.v}</dd><dd className="d">{mayus(f(i.peor.dia, { weekday: 'long', day: 'numeric', month: 'long' }))}</dd></div></dl></div>
    <p className="inf-sel">{T.sobre(i.sobre, i.n)}</p><p className="inf-sel" aria-live="polite">{sem ? T.sem(dm(s.dia)) : mayus(f(s.dia, { weekday: 'long', day: 'numeric', month: 'long' }))}: <b>{s.v}</b></p>
    <ol className="inf-b" style={{ ['--raya' as string]: `${HABITUAL}%` }} data-raya="" {...toca}>{l.map((d) => <li key={d.dia}><button type="button" aria-pressed={d === s} aria-label={`${dm(d.dia)}: ${d.v}`} onClick={() => setSel(d.dia)}><i style={{ height: `${d.v}%` }} /></button></li>)}</ol><p className="inf-ejes"><span>{f(l[0].dia, { day: 'numeric', month: 'short' })}</span><span>{f(i.dias[i.dias.length - 1].dia, { day: 'numeric', month: 'short' })}</span></p>
    <p className="ayuda">{sem ? T.porSemana : T.porDia}</p>{or.length > 1 && v[a]! - v[z]! >= 3 && <p className="inf-f">{T.fuerte(t.indiceT.p[a].toLowerCase(), v[a]!, t.indiceT.p[z].toLowerCase(), v[z]!)}</p>}</section>;
}
function Barras({ x }: { x: Datos }) {
  const l = x.barras, may = l.reduce((a, b) => (b.km > a.km ? b : a), l[0]), { es, setSel, toca } = useRecorre(l.map((b) => b.a), may?.a ?? ''), s = l.find((b) => b.a === es) ?? may, k = x.p.tipo; if (!may?.km) return null; const n = (d: string) => (k === 'anio' ? mayus(f(d, { month: 'long' })) : k === 'trimestre' ? T.sem(dm(d)) : mayus(f(d, { weekday: 'long', day: 'numeric', month: 'long' })));
  return <div className="inf-g"><h3>{T.barras[k]}</h3><p className="inf-sel" aria-live="polite">{n(s.a)}: <b>{ent(s.km)} km</b>, {T.subida(ent(s.m))}</p><ol className="inf-b" {...toca}>{l.map((b) => <li key={b.a}><button type="button" aria-pressed={b === s} aria-label={`${n(b.a)}: ${ent(b.km)} km`} onClick={() => setSel(b.a)}><i style={{ height: `${(b.km / may.km) * 100}%` }} /></button>{k === 'anio' && <small>{f(b.a, { month: 'narrow' })}</small>}</li>)}</ol>{k !== 'anio' && <p className="inf-ejes"><span>{f(l[0].a, { day: 'numeric', month: 'short' })}</span><span>{f(x.p.b, { day: 'numeric', month: 'short' })}</span></p>}</div>;
}
/** Una hazaña: la cifra, qué es y cuándo. Si sale de una salida, lleva a ella. */
function Una({ z }: { z: Hazana }) {
  const D = T.det, v: [string, string] = { larga: [km1(z.v), 'km'], alta: [ent(z.v), 'm'], puerto: [ent(z.v), 'm'], fiel: [ent(z.v), T.veces], w20: [ent(z.v), 'W'], w5: [ent(z.v), 'W'], rapida: [km1(z.v), 'km/h'], racha: [ent(z.v), T.diasU], semana: [ent(z.v), 'km'], mes: [ent(z.v), 'km'], madruga: [horasMin(z.v * 60), 'h'] }[z.k] as [string, string];
  const d = z.k === 'larga' ? D.larga(horasMin(z.x!)) : z.k === 'alta' ? D.alta(km1(z.x!)) : z.k === 'puerto' ? D.puerto(km1(z.x!), km1(z.y!)) : z.k === 'fiel' ? D.fiel(km1(z.x!), crono(z.y!)) : z.k === 'rapida' ? D.rapida(km1(z.x!)) : z.k === 'racha' ? D.racha(dm(z.dia!)) : z.k === 'semana' || z.k === 'mes' ? D.m(ent(z.x!)) : '';
  const que: ReactNode = z.s ? <Link to={`/salida/${z.s.id}`}>{z.s.nombre}</Link> : null, cuando = z.k === 'racha' ? '' : z.k === 'mes' ? mayus(f(z.dia!, { month: 'long' })) : z.k === 'semana' ? T.sem(dm(z.dia!)) : dm(z.dia!);
  return <li><b>{v[0]}<small>{v[1]}</small></b><div><h3>{T.hz[z.k]}</h3>{z.record && <em>{T.record}</em>}<p>{que}{que && cuando ? ', ' : ''}{cuando}{(que || cuando) && d ? '. ' : ''}{d}{d || cuando ? '.' : ''}</p></div></li>;
}
