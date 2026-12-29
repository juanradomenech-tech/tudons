import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { horaDePaso, type Ciclista } from '@tudons/core';
import { t } from '../i18n/es';
import { alLlegar } from '../lib/cambios';
import { ajustes, carga, gramos, planComida, TOMA, type Ajustes } from '../lib/comida';
import { guardaVisto } from '../lib/comidaRuta';
import type { Evento } from '../lib/eventos';
import { ent, horasMin, hoyIso, km1 } from '../lib/formato';
import { guardarCome, leerCiclista } from '../lib/salidas';
import { useWhoop } from '../lib/whoop';
import { Dato } from './Dato';
import type { PorZonas } from './Meteo';
const T = t.comida, L = (x: number) => String(Math.round(x * 10) / 10).replace('.', ','), dia = (f: string, n: number) => new Intl.DateTimeFormat(t.local, { weekday: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.parse(`${f}T12:00Z`) - n * 864e5)), reloj = (m: number) => { const x = (m + 1440) % 1440; return `${Math.floor(x / 60)}:${String(Math.round(x % 60)).padStart(2, '0')}`; };
/** Peso para las cantidades: el del perfil o, si no está, el de WHOOP. */
export const usePeso = (yo: Ciclista | null) => { const w = useWhoop(); return yo?.peso ?? w?.cuerpo?.peso ?? null; };
/** El plan de un evento, con el peso, la previsión y los ajustes de cada uno. null mientras se lee. */
export function useComida(ev: Evento, mt: PorZonas | null) {
  const [yo, setYo] = useState<Ciclista | null>(null), lee = () => { leerCiclista().then(setYo, () => {}); }; useEffect(() => { lee(); return alLlegar(lee); }, []);
  const kg = usePeso(yo), a = useMemo(() => ajustes(yo), [yo]), temp = mt ? Math.max(...mt.l.map((x) => x.temp)) : null, p = useMemo(() => planComida(ev, kg, temp ?? 20, a), [ev, kg, temp, a]);
  useEffect(() => { if (temp !== null || kg) guardaVisto(ev.id, temp, kg); }, [ev.id, temp, kg]);
  return yo ? { p, kg, a, temp, cambia: async (x: Partial<Ajustes>) => { setYo({ ...yo, come: { ...a, ...x } }); await guardarCome({ ...a, ...x }); } } : null;
}
/** Qué comer y beber los días de antes, esa mañana, en marcha y al acabar. */
export function Comida({ ev, m, onKm, onBuscar }: { ev: Evento; m: NonNullable<ReturnType<typeof useComida>>; onKm: (km: number) => void; onBuscar: () => void }) {
  const { p, kg, a, temp, cambia } = m;
  const c = carga(ev), hora = (s: number) => horaDePaso(ev.salida, s).hora, hoy = hoyIso() === ev.fecha, corto = p.gh === 0;
  const filas = [...p.tomas.map((x) => ({ k: `t${x.seg}`, km: x.km, seg: x.seg, b: T.toma(x.g), s: T.que[x.que], agua: false })), ...p.rellenos.map((x) => ({ k: `r${x.id}`, km: x.km, seg: x.seg, b: T.rellena(ent(x.ml)), s: x.nombre, agua: true }))].sort((x, y) => x.seg - y.seg);
  const antes = c.length ? (() => { const g = kg ? gramos(c[0].gkg, kg) : null; return { b: c.map((x) => dia(ev.fecha, x.faltan)).join(' y '), tx: `${g ? T.carga(ent(g[0]), ent(g[1]), ent(Math.round((g[0] + g[1]) / 100) * 10)) : T.cargaKg(c[0].gkg[0], c[0].gkg[1])} ${T.fibra}` }; })() : { b: dia(ev.fecha, 1), tx: T.sinCarga };
  const pasos = [...(hoy ? [] : [antes]), { b: T.alas(reloj(p.previa.min)), tx: `${p.previa.g ? T.previa(p.previa.horas, ent(p.previa.g)) : T.previaKg(p.previa.horas, L(p.previa.gkg))}${p.previa.ml ? ` ${T.previaAgua(ent(p.previa.ml))}` : ''}` }, ...(p.justo ? [{ b: T.justoT, tx: T.justo(TOMA) }] : []),
    { b: T.marcha, tx: corto ? T.corto(p.nal > 0) : [T.bebe(ent(p.mlh / 4)), p.tomas.length ? T.come(p.tomas.length) : T.soloBebida].join(' ') }, { b: T.luegoT, tx: p.luego ? (p.luego.g ? T.luego(ent(p.luego.g), ent(p.luego.prot!)) : T.luegoKg) : T.luegoCorto }];
  const sel = <K extends keyof Ajustes>(k: K, l: [Ajustes[K], string][]) => <label className="campo">{T.a[k]}<select value={String(a[k])} onChange={(e) => cambia({ [k]: l.find(([v]) => String(v) === e.target.value)![0] } as Partial<Ajustes>)}>{l.map(([v, n]) => <option key={String(v)} value={String(v)}>{n}</option>)}</select></label>;
  return <section className="banda previo comida"><h2>{T.titulo}</h2>
    <p className="frase">{corto ? T.fraseCorta(horasMin(p.h * 3600)) : T.frase(horasMin(p.h * 3600))}</p>
    {!corto && <dl className="datos"><Dato q="hidratos" n={T.porHora} v={ent(p.gh)} u="g" /><Dato n={T.bebidaH} v={ent(p.mlh)} u="ml" /><Dato q="sodio" n={T.sodioH} v={ent(p.nah)} u="mg" /><Dato n={T.total} v={ent(p.total)} u="g" /></dl>}
    {!kg && <p className="pi-ojo">{T.peso} <Link to="/perfil">{T.irPerfil}</Link></p>}
    <ul>{pasos.map((x) => <li key={x.b}><b>{x.b}</b><span>{x.tx}</span></li>)}</ul>
    {p.ideal > p.gh && <p className="pi-ojo">{T.tolera(ent(p.ideal), ent(p.gh))}</p>}
    {p.seco && <div className="com-seco"><p className="pi-ojo">{T.seco(km1(p.seco.a), km1(p.seco.b), ent(p.seco.ml))}</p><button className="b sec" onClick={onBuscar}>{T.buscar}</button></div>}
    {filas.length > 0 && <details className="ver-t" open={filas.length <= 8}><summary>{T.unaAuna(filas.length)}</summary><ol className="ruta">{filas.map((x) => <li key={x.k}><button onClick={() => onKm(x.km)}><span className="r-km">{km1(x.km)}</span><span className={x.agua ? 'r-ico com-a' : 'r-ico com-t'} /><span className="r-txt"><b>{x.b}</b><small>{x.s}</small></span><span className="r-hora"><b>{horasMin(x.seg)}</b><small>{hora(x.seg)}</small></span></button></li>)}</ol><p className="ayuda">{T.notaTomas}</p></details>}
    {!corto && <><h3>{T.llevar}</h3><ul className="com-l"><li>{T.bidones(p.bidones, a.bidon, L(p.litros))}</li>{p.polvo > 0 && <li>{T.polvo(ent(p.polvo), ent((p.gl * a.bidon) / 1000))}</li>}{p.tomas.length > 0 && <li>{T.piezas(p.tomas.length, TOMA)}</li>}{p.sodio > 0 && <li>{T.sal(ent(p.sodio), ent(Math.round((p.nal * a.bidon) / 1e4) * 10), L((p.nal * a.bidon * 2.54) / 1e6))}</li>}</ul></>}
    <details className="ver-t"><summary>{T.ajusta}</summary><div className="com-f">{sel('tol', [30, 45, 60, 75, 90].map((x) => [x, T.tolN(x)]))}{sel('bidon', [500, 600, 750, 950].map((x) => [x, `${x} ml`]))}{sel('suda', (['poco', 'normal', 'mucho'] as const).map((x) => [x, T.suda[x]]))}{sel('bebida', [[true, T.conH], [false, T.sinH]])}</div></details>
    <details className="ver-t"><summary>{T.equivT}</summary><table className="tabla sueltos"><tbody>{T.equiv.map(([n, g]) => <tr key={n}><td>{n}</td><td>{g}</td></tr>)}</tbody></table></details>
    <details className="ver-t"><summary>{T.porque}</summary>{T.explica.map((x) => <p className="ayuda" key={x}>{x}</p>)}<p className="ayuda">{T.fuentes} {T.enlaces.map(([n, u], i) => <span key={u}>{i > 0 && ', '}<a href={u} target="_blank" rel="noreferrer">{n}</a></span>)}.</p></details>
    <p className="ayuda">{temp === null ? T.sinTiempo : T.conTiempo(ent(temp))} {ev.objetivoMin ? '' : T.sinObjetivo} {T.nota}</p></section>;
}
