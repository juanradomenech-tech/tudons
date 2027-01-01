import { useEffect, useMemo, useState, type PointerEvent } from 'react';
import { t } from '../i18n/es';
import { deDonde, pegas } from '../lib/clima';
import { diaLocal, ent, horaLocal, hoyIso, km1 } from '../lib/formato';
import { gradoUv, horas, ocaso, uvMax, uvSol, type Hora } from '../lib/meteo';
import type { Salida } from '../lib/salidas';
import { permitida, porDias, ubica, ultima, type Aqui, type DiaTiempo } from '../lib/tiempoDias';
import { Alerta, FLECHA, Icono, Uv } from './Meteo';
import { useAncho } from './Perfil';
/** Siempre la primera y la última; entre ellas, las que caben. */
const huecos = (xs: number[], D: number) => { const n = xs.length - 1, r = [0]; for (let i = 1; i < n; i++) if (xs[i] - xs[r[r.length - 1]] >= D && xs[n] - xs[i] >= D) r.push(i); return [...r, n]; };
const T = t.tiempoAqui, M = t.meteo, FUERTE = 28, f = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, { ...o, timeZone: 'UTC' }).format(new Date(`${d}T12:00Z`)), rumbo = (de: number) => M.rumbos[Math.round(de / 45) % 8], mayus = (s: string) => s[0].toUpperCase() + s.slice(1);
/** El tiempo donde está ahora, hoy y los días siguientes. Sin permiso de ubicación, el de donde suele salir; nunca la pide sin que la pulse. */
export function TiempoAqui({ ss }: { ss: Salida[] | null }) {
  const casa = useMemo(() => (ss ? deDonde(ss) : null), [ss]), [aqui, setAqui] = useState<Aqui | null>(() => ultima()), [pide, setPide] = useState(false), [e, setE] = useState(''), [h, setH] = useState<Hora[] | 'mal' | null>(null), [sel, setSel] = useState<string | null>(null), [vez, setVez] = useState(0), s = aqui ?? casa;
  useEffect(() => { let vivo = true; if (!ultima()) permitida().then((si) => (si ? ubica() : null)).then((x) => { if (vivo && x) setAqui(x); }, () => {}); const v = () => { if (!document.hidden) setVez((x) => x + 1); }, cada = setInterval(v, 3e5); document.addEventListener('visibilitychange', v); return () => { vivo = false; clearInterval(cada); document.removeEventListener('visibilitychange', v); }; }, []);
  useEffect(() => { if (!s) return; let vivo = true; horas(s).then((x) => { if (vivo) setH(x); }, () => { if (vivo) setH((y) => y ?? 'mal'); }); return () => { vivo = false; }; }, [s?.lat, s?.lon, vez]); // eslint-disable-line react-hooks/exhaustive-deps
  const l = useMemo(() => (Array.isArray(h) ? porDias(h, Date.now()) : []), [h, vez]), d = l.find((x) => x.dia === sel) ?? l[0]; // eslint-disable-line react-hooks/exhaustive-deps
  const pulsa = () => { setPide(true); setE(''); ubica().then((x) => { setH(null); setAqui(x); }, (x: Error) => setE(x.message === 'denegado' ? T.denegada : T.falla)).finally(() => setPide(false)); };
  if (ss === null && !aqui) return null;
  return <section className="ti"><header><h2>{T.titulo}</h2><p>{aqui ? T.aqui : casa ? T.casa : T.sin}</p>{!aqui && <button type="button" className="b sec" disabled={pide} onClick={pulsa}>{pide ? T.buscando : T.usar}</button>}</header>{e && <p className="error" role="alert">{e}</p>}
    {s && (h === 'mal' || (h && !d) ? <p>{M.mal}</p> : !h ? <p role="status">{M.trayendo}</p> : <>
      <div className="ti-d" role="group" aria-label={T.dias}>{l.map((x) => <button type="button" key={x.dia} aria-pressed={x === d} aria-label={`${f(x.dia, { weekday: 'long', day: 'numeric', month: 'long' })}: ${M.cielo[x.cielo]}, ${T.entre(ent(x.min), ent(x.max))}`} onClick={() => setSel(x.dia)}><span>{x.dia === hoyIso() ? T.hoy : f(x.dia, { weekday: 'short', day: 'numeric' })}</span><Icono c={x.cielo} noche={x.l.every((q) => q.noche)} /><b>{ent(x.max)}°</b><small>{ent(x.min)}°</small>{deDia(x.l)[0]?.malo && <Alerta malo tx={T.ojo} />}</button>)}</div>
      <Dia key={d.dia} d={d} s={s} todo={h} /></>)}</section>;
}
/** Lo que preocupa entre las 7 y las 20 h, lo peor primero. */
const deDia = (l: Hora[]) => { const q = l.filter((x) => { const h = new Date(x.t).getHours(); return h >= 7 && h <= 20; }); return pegas(q.length ? q : l); };
function Dia({ d, s, todo }: { todo: Hora[]; d: DiaTiempo; s: { lat: number; lon: number } }) {
  const [ref, w] = useAncho(), [cur, setCur] = useState<number | null>(null), { l } = d, a = l[0].t, b = l[l.length - 1].t, G = 23, X = (x: number) => G + ((x - a) / (b - a)) * (w - 2 * G), n = l.length - 1, llueve = l.some((x) => x.mm >= 0.05), D = w > 700 ? 64 : 58;
  // Se rotulan las horas que caben, a pasos iguales; el resto se lee al pasar el dedo.
  const paso = [1, 2, 3, 4, 6, 8].find((k) => ((w - 2 * G) / n) * k >= D) ?? n, esHoy = d.dia === hoyIso(), regular = l.every((x, i) => i < 2 || Math.abs(x.t - l[i - 1].t - (l[1].t - l[0].t)) < 6e4), salto = l.findIndex((x, i) => i > 0 && x.t - l[i - 1].t > 2 * 36e5), ve = esHoy || !regular ? huecos(l.map((x) => X(x.t)), D) : l.map((_, i) => i).filter((i) => i % paso === 0), uvs = l.map((x) => x.uv ?? uvSol(x.t, s.lat, s.lon)), um = uvMax(todo, s, a, b), hayUv = um.v >= 0.5, calculado = l.some((x) => x.uv === undefined), ts = l.map((x) => x.temp), lo = Math.min(...ts), hi = Math.max(...ts), y0 = llueve ? 106 : 84, Y = (v: number) => y0 + (hi - lo < 1 ? 13 : ((hi - v) / (hi - lo)) * 26), base = y0 + 40, pts = l.map((x) => `${X(x.t).toFixed(1)},${Y(x.temp).toFixed(1)}`).join('L');
  const mover = (e: PointerEvent<SVGSVGElement>) => { const q = e.currentTarget.getBoundingClientRect(), z = a + ((e.clientX - q.left - G) / (q.width - 2 * G)) * (b - a); setCur(l.reduce((m, x, i) => (Math.abs(x.t - z) < Math.abs(l[m].t - z) ? i : m), 0)); };
  const lee = (x: Hora, i: number) => `${M.lectura(horaLocal(x.t / 1000), ent(x.temp), M.cielo[x.cielo].toLowerCase(), `${ent(x.viento)} km/h del ${rumbo(x.de)}`)}${x.mm >= 0.05 ? `, ${km1(x.mm)} mm/h` : ''}${hayUv ? `, UV ${ent(uvs[i])}` : ''}`, sol = ocaso(new Date(`${d.dia}T12:00`).getTime(), s.lat, s.lon), p = deDia(l);
  return <><p className="ti-r" aria-live="polite">{cur !== null ? `${lee(l[cur], cur)}.` : <><b>{d.dia === hoyIso() ? T.queda : mayus(f(d.dia, { weekday: 'long', day: 'numeric', month: 'long' }))}.</b> {M.cielo[d.cielo]}, {T.entre(ent(d.min), ent(d.max))}. {T.viento(ent(d.viento), rumbo(d.de))} {d.mm >= 0.1 ? T.llueve(km1(d.mm)) : T.seco}{sol !== null && sol > Date.now() && ` ${T.ocaso(horaLocal(sol / 1000))}`}{hayUv && <> <span className="uv-l" data-g={gradoUv(um.v)}>{M.uv(ent(um.v), M.uvG[gradoUv(um.v)], horaLocal(um.t / 1000))}</span></>}</>}</p>
    {(p.length > 0 || Math.round(um.v) >= 3) && <ul className="ti-a">{p.map((x) => <li key={x.k} data-malo={x.malo || undefined}><Alerta malo={x.malo} />{T.pega[x.k][x.malo ? 1 : 0]}</li>)}{Math.round(um.v) >= 3 && <li><Alerta />{M.uvCrema}</li>}</ul>}
    <div ref={ref} className="lienzo franja">{w > 0 && <svg width={w} height={base + (hayUv ? 58 : 32)} role="img" aria-label={l.map((x, i) => lee(x, i)).join('. ')} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setCur(null); }}>
      <path d={`M${X(a)},${base}L${pts}V${base}Z`} className="me-ar" /><path d={`M${pts}`} className="me-cu" />
      {ve.map((i) => { const x = l[i], q = X(x.t); return <g key={x.t}><path d={`M${q} 0V9`} className="fr-g" /><text x={q} y={25} textAnchor="middle" className="me-ho en">{esHoy && i === 0 ? T.ahora : horaLocal(x.t / 1000)}</text><Icono c={x.cielo} noche={x.noche} x={q - 14} y={31} l={28} />{x.mm >= 0.05 && <text x={q} y={73} textAnchor="middle" className="me-mm">{km1(x.mm)} mm</text>}
        <circle cx={q} cy={Y(x.temp)} r={4} className="me-p en" /><text x={q} y={Y(x.temp) - 9} textAnchor="middle" className="me-g fr-t">{ent(x.temp)}°</text>
        <g data-l={x.viento >= FUERTE ? 'cara' : 'lado'} className="fr-v"><path d={FLECHA} transform={`translate(${q - 10} ${base + 16}) rotate(${Math.round(x.de + 90) % 360})`} /><text x={q + 2} y={base + 21}>{ent(x.viento)}</text></g>{hayUv && <Uv v={uvs[i]} x={q} y={base + 47} />}</g>; })}
      {cur !== null && <line x1={X(l[cur].t)} x2={X(l[cur].t)} y1={Y(l[cur].temp)} y2={base} className="fr-c" />}</svg>}</div>
    <p className="ayuda">{salto > 1 ? T.notaMixta(horaLocal(l[salto - 1].t / 1000)) : T.nota[d.cada > 1 ? 1 : 0]}{l.some((x) => x.viento >= FUERTE) && ` ${T.fuerte}`}{hayUv && ` ${M.uvNota}${calculado ? ` ${T.uvCalc}` : ''}`} {T.de} <a href="https://www.met.no/en" target="_blank" rel="noreferrer">MET Norway</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noreferrer">CC BY 4.0</a>).{diaLocal(Date.now() / 1000) < d.dia && d.l[0].t - Date.now() > 2.5 * 864e5 && ` ${T.pronto}`}</p></>;
}
