import { useEffect, useMemo, useState } from 'react';
import { t } from '../i18n/es';
import type { Evento } from '../lib/eventos';
import { ent, horaZona, km1 } from '../lib/formato';
import { lado, ocaso, pasosMeteo, prevision, sensacion, type Cielo, type Hora } from '../lib/meteo';
const T = t.meteo, FLOJO = 10;
const NUBE = 'M7 19h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.1 9.7 4.7 4.7 0 0 0 7 19Z', SOL = <><circle cx={12} cy={12} r={4.2} /><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7" /></>;
const Icono = ({ c }: { c: Cielo }) => <svg viewBox="0 0 24 24" className="me-i" data-c={c} aria-hidden="true">{c === 'sol' ? SOL : c === 'claros' ? <><path d="M9 3.2v1.6M3.6 5.4l1.1 1.1M2 10.6h1.6M14.4 5.4l-1.1 1.1M5.6 10a3.6 3.6 0 0 1 6.6-2.4" /><path d={NUBE} transform="translate(2 1.5)" /></> : c === 'niebla' ? <path d="M4 8h16M6 12h14M4 16h13" /> : <><path d={NUBE} transform={c === 'nubes' ? undefined : 'translate(0 -3.5)'} />{c === 'lluvia' && <path d="M8 18.5 7 21M12.5 18.5l-1 2.5M17 18.5 16 21" />}{c === 'tormenta' && <path d="m13 14-2.5 4h3L11 22" />}{c === 'nieve' && <path d="M8 19.5h.01M12 21h.01M16 19.5h.01" strokeWidth={2.6} />}</>}</svg>;

/** El tiempo que hará a la hora de pasar por la salida, lo más alto y la meta. */
export function Meteo({ ev }: { ev: Evento }) {
  const r = ev.recorrido, pasos = useMemo(() => pasosMeteo(ev), [ev]), [h, setH] = useState<(Hora | null)[] | 'mal' | null>(null), fin = pasos[pasos.length - 1].t, dias = (pasos[0].t - Date.now()) / 864e5, pasado = fin < Date.now(), lejos = dias > 10;
  useEffect(() => { if (pasado || lejos) return; let vivo = true; const lee = () => prevision(pasos).then((x) => { if (vivo) setH(x); }, () => { if (vivo) setH((y) => y ?? 'mal'); }); lee(); const v = () => { if (!document.hidden) lee(); }; document.addEventListener('visibilitychange', v); return () => { vivo = false; document.removeEventListener('visibilitychange', v); }; }, [pasos, pasado, lejos]);
  if (pasado) return null;
  const marco = (x: React.ReactNode) => <section className="banda meteo"><h2>{T.titulo}</h2>{x}</section>;
  if (lejos) return marco(<p>{T.lejos}</p>); if (h === 'mal') return marco(<p>{T.mal}</p>); if (!h) return marco(<p role="status">{T.trayendo}</p>); if (!h[0]) return marco(<p>{T.lejos}</p>);
  const l = pasos.flatMap((p, i) => (h[i] ? [{ ...p, h: h[i]! }] : [])), alto = l.find((x) => x.sitio === 'alto'), v = Math.max(...l.map((x) => x.h.viento)), medio = alto?.km ?? r.distanciaKm / 2, tramos = [lado(r, 0, medio, l[0].h.de), lado(r, medio, r.distanciaKm, l[l.length - 1].h.de)] as const, mm = Math.max(...l.map((x) => x.h.mm));
  const viento = v < FLOJO ? T.flojo : T.viento(ent(v), tramos[0], tramos[1], !!alto), baja = alto && alto.ele !== null && l[l.length - 1].ele !== null && alto.ele - l[l.length - 1].ele! > 150 ? alto.h.temp : null, frio = baja !== null && baja <= 10 ? sensacion(baja, 40) : null, sol = ocaso(fin, pasos[pasos.length - 1].lat, pasos[pasos.length - 1].lon), avisos = [mm >= 0.1 && T.llueve, frio !== null ? T.frio(ent(baja!), ent(frio)) : baja !== null && baja <= 15 && T.capa, l.some((x) => x.h.temp >= 30) && T.calor, sol !== null && fin > sol - 15 * 6e4 && T.noche(horaZona(sol, ev.zona))].filter((x): x is string => !!x);
  return marco(<><p className="me-v">{viento}</p>
    <ul className="me-l">{l.map((x) => <li key={x.sitio}><span className="me-s"><b>{x.sitio === 'alto' && x.ele !== null ? T.alto(ent(x.ele)) : T.sitio[x.sitio]}</b><small>{x.sitio === 'alto' ? `km ${km1(x.km)}, ` : ''}{horaZona(x.t, ev.zona)}</small></span><Icono c={x.h.cielo} /><b className="me-t">{ent(x.h.temp)}°</b><span className="me-d">{T.cielo[x.h.cielo]}{x.h.mm >= 0.1 ? `, ${km1(x.h.mm)} mm/h` : ''}<small>{T.sopla(ent(x.h.viento), T.rumbos[Math.round(x.h.de / 45) % 8])}</small></span></li>)}</ul>
    {avisos.length > 0 && <ul className="me-a">{avisos.map((x) => <li key={x}>{x}</li>)}</ul>}
    <p className="ayuda">{ev.objetivoMin ? T.nota : T.notaSin} <a href="https://www.met.no/en" target="_blank" rel="noreferrer">MET Norway</a> (<a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noreferrer">CC BY 4.0</a>).{dias > 2.5 && ` ${T.pronto}`}</p></>);
}
