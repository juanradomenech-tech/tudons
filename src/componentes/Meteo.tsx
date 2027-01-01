import { useEffect, useMemo, useState } from 'react';
import { t } from '../i18n/es';
import { pegas } from '../lib/clima';
import type { Evento } from '../lib/eventos';
import { ent, horaZona, km1 } from '../lib/formato';
import { gradoUv, lado, ocaso, pasosMeteo, porZonas, prevision, sensacion, uvRuta, type Cielo, type Hora, type Media } from '../lib/meteo';
import { useAncho } from './Perfil';
const T = t.meteo, FLOJO = 10;
const NUBE = 'M7 19h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 9.7 4.7 4.7 0 0 0 7 19Z', SOL = <><circle cx={12} cy={12} r={4.2} /><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7" /></>;
export const Icono = ({ c, noche, x, y, l }: { c: Cielo; noche?: boolean; x?: number; y?: number; l?: number }) => <svg viewBox="0 0 24 24" className="me-i" data-c={c === 'sol' && noche ? 'luna' : c} aria-hidden="true" x={x} y={y} width={l} height={l}>{c === 'sol' ? noche ? <path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7Z" /> : SOL : c === 'claros' ? <g transform="translate(-.5 0)"><path className={noche ? undefined : 'me-sol'} d="M9 3.2v1.6M3.6 5.4l1.1 1.1M2 10.6h1.6M14.4 5.4l-1.1 1.1M5.6 10a3.6 3.6 0 0 1 6.6-2.4" /><path d={NUBE} transform="translate(2 1.5)" /></g> : c === 'niebla' ? <path d="M4 8h16M6 12h14M4 16h13" /> : <><path d={NUBE} transform={c === 'nubes' ? 'translate(0 -.7)' : 'translate(0 -3.5)'} />{c === 'lluvia' && <path d="M8 18.5 7 21M12.5 18.5l-1 2.5M17 18.5 16 21" />}{c === 'tormenta' && <path d="m13 14-2.5 4h3L11 22" />}{c === 'nieve' && <path d="M8 19.5h.01M12 21h.01M16 19.5h.01" strokeWidth={2.6} />}</>}</svg>;

/** Triángulo: no conviene salir. Círculo: a tener en cuenta. */
export const Alerta = ({ malo, tx }: { malo?: boolean; tx?: string }) => <svg viewBox="0 0 24 24" className="alerta" data-malo={malo || undefined} {...(tx ? { role: 'img', 'aria-label': tx } : { 'aria-hidden': true })}>{malo ? <path d="M12 2.6 22.8 21.4H1.2Z" /> : <circle cx={12} cy={12} r={10.4} />}<path className="al-s" d={malo ? 'M12 9.4v5.4M12 18.2v.1' : 'M12 6.6v6.6M12 17.2v.1'} /></svg>;
/** El índice ultravioleta de una hora: un punto del color de su grado y el número. */
export const Uv = ({ v, x, y }: { v: number; x: number; y: number }) => <g className="uv" data-g={gradoUv(v)}><circle cx={x - 17} cy={y - 4.5} r={3.5} /><text x={x + 5} y={y} textAnchor="middle">UV {ent(v)}</text></g>;
/** El tiempo que hará a la hora de pasar por la salida, lo más alto y la meta. */
export function Meteo({ ev }: { ev: Evento }) {
  const r = ev.recorrido, pasos = useMemo(() => pasosMeteo(ev), [ev]), [h, setH] = useState<(Hora | null)[] | 'mal' | null>(null), [uv, setUv] = useState<{ v: number; t: number } | null>(null), fin = pasos[pasos.length - 1].t, dias = (pasos[0].t - Date.now()) / 864e5, pasado = fin < Date.now(), lejos = dias > 10;
  useEffect(() => { if (pasado || lejos) return; let vivo = true; const lee = () => (uvRuta(ev).then((x) => { if (vivo) setUv(x); }, () => {}), prevision(pasos)).then((x) => { if (vivo) setH(x); }, () => { if (vivo) setH((y) => y ?? 'mal'); }); lee(); const v = () => { if (!document.hidden) lee(); }; document.addEventListener('visibilitychange', v); return () => { vivo = false; document.removeEventListener('visibilitychange', v); }; }, [pasos, pasado, lejos]);
  if (pasado) return null;
  const marco = (x: React.ReactNode) => <section className="banda meteo"><h2>{T.titulo}</h2>{x}</section>;
  if (lejos) return marco(<p>{T.lejos}</p>); if (h === 'mal') return marco(<p>{T.mal}</p>); if (!h) return marco(<p role="status">{T.trayendo}</p>); if (!h[0]) return marco(<p>{T.lejos}</p>);
  const l = pasos.flatMap((p, i) => (h[i] ? [{ ...p, h: h[i]! }] : [])), alto = l.find((x) => x.sitio === 'alto'), v = Math.max(...l.map((x) => x.h.viento)), medio = alto?.km ?? r.distanciaKm / 2, tramos = [lado(r, 0, medio, l[0].h.de), lado(r, medio, r.distanciaKm, l[l.length - 1].h.de)] as const, mm = Math.max(...l.map((x) => x.h.mm));
  const viento = v < FLOJO ? T.flojo : T.viento(ent(v), tramos[0], tramos[1], !!alto), baja = alto && alto.ele !== null && l[l.length - 1].ele !== null && alto.ele - l[l.length - 1].ele! > 150 ? alto.h.temp : null, frio = baja !== null && baja <= 10 ? sensacion(baja, 40) : null, sol = ocaso(fin, pasos[pasos.length - 1].lat, pasos[pasos.length - 1].lon), malas = pegas(l.map((x) => x.h)).filter((x) => x.malo).map((x) => x.k), avisos = [mm >= 0.1 && !malas.includes('lluvia') && T.llueve, frio !== null ? T.frio(ent(baja!), ent(frio)) : baja !== null && baja <= 15 && T.capa, l.some((x) => x.h.temp >= 30) && !malas.includes('calor') && T.calor, sol !== null && fin > sol - 15 * 6e4 && T.noche(horaZona(sol, ev.zona)), uv !== null && Math.round(uv.v) >= 3 && T.uvCrema].filter((x): x is string => !!x);
  return marco(<><p className="me-v">{viento}{uv && <> <span className="uv-l" data-g={gradoUv(uv.v)}>{T.uv(ent(uv.v), T.uvG[gradoUv(uv.v)], uv.v >= 0.5 ? horaZona(uv.t, ev.zona) : '')}</span></>}</p>
    <ul className="me-l">{l.map((x) => <li key={x.sitio}><span className="me-s"><b>{x.sitio === 'alto' && x.ele !== null ? T.alto(ent(x.ele)) : T.sitio[x.sitio]}</b><small>{x.sitio === 'alto' ? `km ${km1(x.km)}, ` : ''}{horaZona(x.t, ev.zona)}</small></span><Icono c={x.h.cielo} /><b className="me-t">{ent(x.h.temp)}°</b><span className="me-d">{T.cielo[x.h.cielo]}{x.h.mm >= 0.1 ? `, ${km1(x.h.mm)} mm/h` : ''}<small>{T.sopla(ent(x.h.viento), T.rumbos[Math.round(x.h.de / 45) % 8])}</small></span></li>)}</ul>
    {avisos.length + malas.length > 0 && <ul className="me-a">{malas.map((k) => <li key={k} data-malo><Alerta malo />{t.tiempoAqui.pega[k][1]}</li>)}{avisos.map((x) => <li key={x}><Alerta />{x}</li>)}</ul>}
    <p className="ayuda">{ev.objetivoMin ? T.nota : T.notaSin} <a href="https://www.met.no/en" target="_blank" rel="noreferrer">MET Norway</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noreferrer">CC BY 4.0</a>).{dias > 2.5 && ` ${T.pronto}`}</p></>);
}

export interface PorZonas { l: Media[]; cada: number; cuando: (km: number) => number }
/** El tiempo por el recorrido. null mientras no llega, o si no hay previsión para ese día. */
export function usePorZonas(ev: Evento, activa: boolean): PorZonas | null {
  const [z, setZ] = useState<PorZonas | null>(null);
  useEffect(() => { setZ(null); const p = pasosMeteo(ev); if (!activa || p[p.length - 1].t < Date.now() || p[0].t - Date.now() > 10 * 864e5) return; let vivo = true; porZonas(ev).then((x) => { if (vivo) setZ(x); }, () => {}); return () => { vivo = false; }; }, [ev, activa]);
  return z;
}
/** Apunta a la derecha, que es hacia donde se avanza en el perfil. */
export const FLECHA = 'M-6.5 0H6.5M2-4.5 6.5 0 2 4.5';
const GIRO = { cara: 180, favor: 0, lado: 90 } as const, vie = (x: Media) => `${ent(x.viento)} km/h del ${T.rumbos[Math.round(x.de / 45) % 8]}, ${T.lado[x.lado]}`;
/** Lo que hace en un kilómetro cualquiera, para leerlo al deslizar por el perfil. */
export function enElKm({ l, cuando }: PorZonas, km: number, zona: string): string {
  // Por la hora, no por la distancia: subiendo, un kilómetro dura mucho más.
  const t0 = cuando(km), i = l.findIndex((x) => x.t >= t0), j = i < 0 ? l.length - 1 : Math.max(1, i), a = l[j - 1], b = l[j], f = b.t > a.t ? Math.max(0, Math.min(1, (t0 - a.t) / (b.t - a.t))) : 0, m = (x: number, y: number) => x + (y - x) * f, c = f < 0.5 ? a : b;
  return T.lectura(horaZona(Math.round(t0 / 6e4) * 6e4, zona), ent(m(a.temp, b.temp)), T.cielo[c.cielo].toLowerCase(), vie({ ...c, viento: m(a.viento, b.viento) })) + (a.uv !== undefined && b.uv !== undefined ? `, UV ${ent(m(a.uv, b.uv))}` : '');
}
/** Franja pegada al perfil, con su misma escala: cada dato cae en la zona por la que se va a esa hora. */
export function Franja({ z, dist, zona, km, onKm }: { z: PorZonas; dist: number; zona: string; km: number | null; onKm: (km: number) => void }) {
  const { l } = z, [ref, w] = useAncho(), X = (k: number) => (k / dist) * w, llueve = l.some((x) => x.mm >= 0.05), M = 23, D = w > 700 ? 64 : 58, n = l.length - 1, xs = l.map((x) => Math.max(M, Math.min(w - M, X(x.km))));
  // Subiendo, media hora ocupa poco perfil. Se rotulan los datos que caben, siempre con la salida y la meta; el resto se lee al deslizar.
  const ve = [0]; for (let i = 1; i < n; i++) if (xs[i] - xs[ve[ve.length - 1]] >= D && xs[n] - xs[i] >= D) ve.push(i); ve.push(n);
  const ts = l.map((x) => x.temp), lo = Math.min(...ts), hi = Math.max(...ts), y0 = llueve ? 106 : 84, Y = (v: number) => y0 + (hi - lo < 1 ? 13 : ((hi - v) / (hi - lo)) * 26), base = y0 + 40, hayUv = l.some((x) => (x.uv ?? 0) >= 0.5), H = base + (hayUv ? 58 : 32), pts = l.map((x) => `${X(x.km).toFixed(1)},${Y(x.temp).toFixed(1)}`).join('L');
  const mover = (e: React.PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(); onKm(Math.max(0, Math.min(dist, ((e.clientX - b.left) / b.width) * dist))); };
  return <div ref={ref} className="lienzo franja">{w > 0 && <svg width={w} height={H} role="img" aria-label={T.franja(l.map((x) => `${horaZona(x.t, zona)}, km ${km1(x.km)}: ${ent(x.temp)}°, ${T.cielo[x.cielo].toLowerCase()}, ${vie(x)}`).join('. '))} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }}>
    <path d={`M${pts}V${base}H0Z`} className="me-ar" /><path d={`M${pts}`} className="me-cu" />
    {ve.map((i) => { const x = l[i]; return <g key={x.t}><path d={`M${X(x.km)} 0V5L${xs[i]} 9`} className="fr-g" /><text x={xs[i]} y={25} textAnchor="middle" className="me-ho en">{horaZona(x.t, zona)}</text><Icono c={x.cielo} noche={x.noche} x={xs[i] - 14} y={31} l={28} />{x.mm >= 0.05 && <text x={xs[i]} y={73} textAnchor="middle" className="me-mm">{km1(x.mm)} mm</text>}
      <circle cx={X(x.km)} cy={Y(x.temp)} r={4} className="me-p en" /><text x={xs[i]} y={Y(x.temp) - 9} textAnchor="middle" className="me-g fr-t">{ent(x.temp)}°</text>
      <g data-l={x.lado} className="fr-v"><path d={FLECHA} transform={`translate(${xs[i] - 10} ${base + 16}) rotate(${Math.round(x.giro)})`} /><text x={xs[i] + 2} y={base + 21}>{ent(x.viento)}</text></g>{hayUv && <Uv v={x.uv ?? 0} x={xs[i]} y={base + 47} />}</g>; })}
    {km !== null && <line x1={X(km)} x2={X(km)} y1={0} y2={base} className="fr-c" />}</svg>}</div>;
}
export function PieFranja({ z }: { z: PorZonas }) {
  const hay = (['cara', 'favor', 'lado'] as const).filter((k) => z.l.some((x) => x.lado === k));
  return <p className="fr-ley"><span>{T.franjaTx[z.cada]}</span>{hay.map((k) => <span key={k} data-l={k} className="fr-v"><svg width={16} height={16} viewBox="-8 -8 16 16" aria-hidden="true"><path d={FLECHA} transform={`rotate(${GIRO[k]})`} /></svg>{T.lado[k]}</span>)}{z.l.every((x) => x.viento < FLOJO) && <span>{T.flojo}</span>}{z.l.some((x) => (x.uv ?? 0) >= 0.5) && <span>{T.uvNota}</span>}</p>;
}
