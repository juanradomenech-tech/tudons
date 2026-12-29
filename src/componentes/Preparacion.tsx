import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { porSegundo, repartoCien, type Ciclista, type Series } from '@tudons/core';
import { t } from '../i18n/es';
import { leerEventos, type Evento } from '../lib/eventos';
import { costo, type Carga } from '../lib/forma';
import { frescor } from '../lib/forma42';
import { conSigno, crono, diaLocal, ent, horasMin, hoyIso } from '../lib/formato';
import { histo, histogramas, reparto, type Histo, type Tres } from '../lib/intensidad';
import { aprende } from '../lib/pico';
import { situacion, tocaba } from '../lib/preparacion';
import { deducir, leerSeries, type Salida } from '../lib/salidas';
import { diaDe, entrenoDe, useWhoop, type DatosWhoop } from '../lib/whoop';
import { Dato } from './Dato';
import { useCargas } from './Forma';
import { NotaSalida } from './Nota';
import { SalidaWhoop } from './Whoop';
const T = t.prep, NIV = ['suave', 'medio', 'fuerte'] as const, suma = (v: Tres) => v[0] + v[1] + v[2];
/** Una salida dentro de la preparación: cómo se llegaba, qué tocaba y si fue más o menos dura de lo habitual. */
export function Preparacion({ s, d, ss, cs, yo, w, ftp, fcMax }: { s: Salida; d: Series; ss: Salida[]; cs: Carga[]; yo: Ciclista; w: DatosWhoop | null | undefined; ftp: number | null; fcMax: number | null }) {
  const [evs, setEvs] = useState<Evento[] | null>(null), dia = diaLocal(s.inicio), hoy = hoyIso(); useEffect(() => { leerEventos().then(setEvs, () => setEvs([])); }, []);
  const modelo = useMemo(() => aprende(cs, yo.tests ?? [], hoy).modelo, [cs, yo, hoy]), x = useMemo(() => situacion({ ss, cs }, s, modelo), [ss, cs, s, modelo]), p = useMemo(() => (evs ? tocaba({ ss, cs, yo, evs, w, modelo }, dia) : null), [ss, cs, yo, evs, w, modelo, dia]);
  const k = ftp && !Number.isNaN(s.resumen.wMedia) ? 'w' : fcMax && !Number.isNaN(s.resumen.fcMedia) ? 'fc' : null, ref = k === 'w' ? ftp! : fcMax!, mia = useMemo(() => (k ? reparto({ w: histo(porSegundo(d.t, d.w)), fc: histo(porSegundo(d.t, d.fc)) }, k, ref) : null), [d, k, ref]);
  const previas = useMemo(() => ss.filter((q) => q.inicio < s.inicio && q.inicio > s.inicio - 42 * 86400), [ss, s]), [hs, setHs] = useState<Map<string, Histo> | null>(null);
  useEffect(() => { if (!k) return; let vivo = true; histogramas(previas, (m, f) => { if (!f) setHs(m); }, () => vivo).catch(() => {}); return () => { vivo = false; }; }, [previas, k]);
  const suele = useMemo(() => { if (!k || !hs) return null; const v: Tres = [0, 0, 0]; let n = 0; for (const h of hs.values()) { const r = reparto(h, k, ref); if (suma(r) > 0) { n++; r.forEach((q, i) => { v[i] += q; }); } } return n >= 5 ? repartoCien([...v]) : null; }, [hs, k, ref]);
  if (!x) return null; const cu = costo(ss, cs, s.id), a = x.antes, z = x.despues, tot = mia ? suma(mia) : 0, pc = mia && tot ? repartoCien([...mia]) : null, dif = x.media ? Math.round((x.carga / x.media.v - 1) * 100) : null, luego = (v: string) => `. ${T.luego(v)}`;
  return <section className="wh-salida prep"><h2>{T.titulo}</h2>
    <ul className="frases">{a && <li>{T.llegabas[frescor(a.forma - a.fatiga)]}</li>}{dif !== null && <li>{T.frente(ent(x.carga), dif, ent(x.media!.v))}{x.estimada && ` ${x.pulso ? T.estimadaPulso : T.estimada}`}</li>}{cu && <li>{T.costo[cu]}</li>}{dif === null && x.estimada && <li>{T.carga(ent(x.carga))} {(x.pulso ? T.estimadaPulso : T.estimada)}</li>}</ul>
    {a && z && <dl className="datos"><Dato q="punta" n={t.pico.punta + luego(ent(z.punta))} v={ent(a.punta)} /><Dato q="forma" n={t.curva.forma + luego(ent(z.forma))} v={ent(a.forma)} /><Dato q="fatiga" n={t.curva.fatiga + luego(ent(z.fatiga))} v={ent(a.fatiga)} /><Dato q="frescura" n={t.curva.frescura + luego(conSigno(z.forma - z.fatiga))} v={conSigno(a.forma - a.fatiga)} /></dl>}
    <div className="dos-col">
      {p && <div><h3>{T.plan}</h3><table className="tabla sueltos"><tbody><tr><td>{T.tocaba}</td><td>{t.pico.tipo[p.tipo]}{p.carga > 0 && `: ${t.pico.dia(ent(p.carga), horasMin(p.min * 60))}`}</td></tr><tr><td>{T.hiciste(x.dia.n)}</td><td>{t.pico.dia(ent(x.dia.carga), horasMin(x.dia.seg))}</td></tr></tbody></table><p className="ayuda">{T.cumple(p.tipo, p.carga ? x.dia.carga / p.carga : null)} <Link to="/">{t.pico.verPlan}</Link></p></div>}
      {pc && <div><h3>{t.intens.titulo}</h3><ul className="zonas tres">{NIV.map((n, i) => <li key={n}><span>{t.intens.n[n]}{suele && <small>{T.sueles(suele[i])}</small>}</span><b>{crono(mia![i])}<small>{pc[i]} %</small></b><i style={{ ['--v' as string]: `${pc[i]}%` }} /></li>)}</ul><p className="ayuda">{k === 'w' ? t.intens.queW(ent(ref * 0.75), ent(ref * 1.05)) : t.intens.queFc(ent(ref * 0.7), ent(ref * 0.8))}</p></div>}
    </div></section>;
}
/** Lo mismo que en la salida, para un evento ya hecho: la preparación y WHOOP ese día. */
export function PreparacionEvento({ s }: { s: Salida }) {
  const { ss, cs, yo } = useCargas(), w = useWhoop(), [d, setD] = useState<Series | null>(null), ref = useMemo(() => (ss ? deducir(ss) : null), [ss]);
  useEffect(() => { let vivo = true; leerSeries(s).then((x) => { if (vivo) setD(x); }, () => {}); return () => { vivo = false; }; }, [s]);
  return <div className="tras-ev"><NotaSalida s={s} />{d && ss && yo && ref && <Preparacion s={s} d={d} ss={ss} cs={cs} yo={yo} w={w} ftp={yo.ftp || ref.aparato.ftp || ref.ftp} fcMax={yo.fcMax || ref.fcMax} />}{w && <SalidaWhoop w={w} e={entrenoDe(w, s)} d={diaDe(w, s)} inicio={s.inicio} />}</div>;
}
