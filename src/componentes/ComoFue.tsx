import type { KeyboardEvent, PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Realizado } from '@tudons/core';
import { t } from '../i18n/es';
import { crono, ent, horasMin, km1 } from '../lib/formato';
import { difCorta, duracionHabla } from '../lib/pasos';
import type { Hecho } from '../lib/realizado';
import { diaDe, entrenoDe, useWhoop } from '../lib/whoop';
import { cuentaDesde, type Evento } from '../lib/eventos';
import { Dato } from './Dato';
import { useAncho } from './Perfil';
const T = t.fue, hay = (x: number | null | undefined): x is number => typeof x === 'number' && !Number.isNaN(x);

/** Dónde se perdió y dónde se ganó más tiempo entre dos puntos seguidos. */
export function tramosClave(x: Realizado, salida: string, meta: string, oficial: boolean) {
  const l = x.pasos.filter((p) => p.dif !== null); if (l.length < 2) return [];
  let dA = x.curva?.dif[0] ?? 0, nA = salida, kA = -1; const v = l.map((p) => { const n = p.meta ? meta : p.nombre, q = { de: nA, a: n, d: p.dif! - dA, q: x.paradas.reduce((a, z) => a + (z.km > kA && z.km <= p.km ? z.seg : 0), 0) }; kA = p.km; dA = p.dif!; nA = n; return q; });
  const peor = v.reduce((a, b) => (b.d > a.d ? b : a)), mejor = v.reduce((a, b) => (b.d < a.d ? b : a));
  return [...(peor.d >= 20 ? [T.perdiste(peor.de, peor.a, duracionHabla(peor.d), oficial && peor.q >= 15 ? duracionHabla(peor.q) : '')] : []), ...(mejor.d <= -20 ? [T.ganaste(mejor.de, mejor.a, duracionHabla(mejor.d))] : [])];
}

/** Diferencia con el objetivo a lo largo del recorrido: arriba, por delante; abajo, por detrás. */
function Curva({ titulo, c, fin, cur, onCur }: { titulo: string; c: NonNullable<Realizado['curva']>; fin: number; cur: number | null; onCur: (k: number) => void }) {
  const [ref, w] = useAncho(), H = 150, min = Math.min(-60, ...c.dif), max = Math.max(60, ...c.dif), pasoS = [60, 120, 300, 600, 900, 1800, 3600].find((p) => (max - min) / p <= 4) ?? 7200;
  const a = Math.floor(min / pasoS) * pasoS, b = Math.ceil(max / pasoS) * pasoS, y = (d: number) => 6 + ((d - a) / (b - a)) * (H - 12), px = (k: number) => (k / fin) * w, linea = c.km.map((k, i) => `${px(k).toFixed(1)},${y(c.dif[i]).toFixed(1)}`).join('L'), u = c.km.length - 1;
  const en = (k: number) => { let i = c.km.findIndex((z) => z >= k); if (i < 0) i = u; return c.dif[i]; }, pasoX = [1, 2, 5, 10, 20, 25, 50, 100].find((p) => (fin / p) * 46 < w) ?? 200;
  const mover = (e: PointerEvent<SVGSVGElement>) => { const q = e.currentTarget.getBoundingClientRect(); onCur(Math.max(0, Math.min(c.km[u], ((e.clientX - q.left) / q.width) * fin))); };
  const tecla = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 0.5 : e.key === 'ArrowLeft' ? -0.5 : 0; if (d) { e.preventDefault(); onCur(Math.max(0, Math.min(c.km[u], (cur ?? 0) + d))); } };
  const k = cur === null ? c.km[u] : Math.min(cur, c.km[u]), z = en(k), dice = `km ${km1(k)}: ${Math.abs(z) < 15 ? T.clavado : T.vas(duracionHabla(z), z > 0)}`;
  return <div className="curva"><div className="g-cab"><h3>{titulo}</h3><b>{difCorta(z)}</b><small>km {km1(k)}</small></div>
    <div ref={ref} className="lienzo">{w > 0 && <svg width={w} height={H + 22} role="slider" tabIndex={0} aria-label={titulo} aria-valuemin={0} aria-valuemax={Math.round(fin)} aria-valuenow={Math.round(k)} aria-valuetext={dice} onKeyDown={tecla} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); mover(e); }} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }}>
      <defs><clipPath id="c-del"><rect x={0} y={0} width={w} height={y(0)} /></clipPath><clipPath id="c-det"><rect x={0} y={y(0)} width={w} height={H - y(0)} /></clipPath></defs>
      {Array.from({ length: Math.round((b - a) / pasoS) + 1 }, (_, i) => a + i * pasoS).map((d) => <line key={d} x1={0} x2={w} y1={y(d)} y2={y(d)} className={d === 0 ? 'c-cero' : 'g-reja'} />)}
      <path d={`M0,${y(0)}L${linea}L${px(c.km[u])},${y(0)}Z`} className="c-del" clipPath="url(#c-del)" /><path d={`M0,${y(0)}L${linea}L${px(c.km[u])},${y(0)}Z`} className="c-det" clipPath="url(#c-det)" /><path d={`M${linea}`} className="c-linea" />
      {Array.from({ length: Math.round((b - a) / pasoS) + 1 }, (_, i) => a + i * pasoS).filter((d) => d !== 0).map((d) => <text key={d} x={5} y={d < 0 ? y(d) + 14 : y(d) - 4} className="eje">{`${d < 0 ? '−' : '+'}${Math.abs(d) / 60} min`}</text>)}
      {Array.from({ length: Math.floor(fin / pasoX) + 1 }, (_, i) => i * pasoX).map((q) => <text key={q} x={q === 0 ? 5 : px(q)} y={H + 17} textAnchor={q === 0 ? 'start' : px(q) > w - 14 ? 'end' : 'middle'} className="eje">{q}{q === 0 ? ' km' : ''}</text>)}
      {cur !== null && <g className="cursor"><line x1={px(k)} x2={px(k)} y1={0} y2={H} /><circle cx={px(k)} cy={y(z)} r={4.5} /></g>}</svg>}</div>
    <p className="leyenda"><span><i className="c-l1" />{T.delante}</span><span><i className="c-l2" />{T.detras}</span></p></div>;
}

export function ComoFue({ ev, h, km, onKm }: { ev: Evento; h: Hecho; km: number | null; onKm: (k: number) => void }) {
  const { x, s } = h, w = useWhoop(!s.ejemplo), we = entrenoDe(w, s), wd = diaDe(w, s), obj = ev.objetivoMin ? ev.objetivoMin * 60 : null, r = ev.recorrido;
  // En una ruta propia manda el tiempo en marcha, como en el ciclocomputador; en una marcha con hora oficial, el reloj no se para.
  const oficial = cuentaDesde(ev) === 'oficial', difM = x.llego !== null ? x.dif : null, difT = obj && x.llego !== null ? x.total - obj : null, para = x.parado >= 15;
  const titular = !oficial && para && difM !== null ? (Math.abs(difM) < 15 ? T.marchaJusto(crono(x.marcha)) : T.marchaF(crono(x.marcha), duracionHabla(difM), difM > 0)) : x.llego === null ? T.hasta(km1(x.hastaKm), km1(r.distanciaKm)) : x.dif === null ? T.hecho(crono(x.total)) : Math.abs(x.dif) < 15 ? T.justo(crono(x.total)) : T.frase(crono(x.total), duracionHabla(x.dif), x.dif > 0);
  const claves = [...(!oficial && para && difT !== null ? [T.conParadas(crono(x.total), duracionHabla(difT), difT > 0)] : []), ...tramosClave(x, t.evento.salidaPunto, t.evento.metaPunto, oficial)], g = s.grabaciones.find((q) => q.id === s.principal), dev = g?.dispositivo ?? g?.marca;
  return <section className="banda como-fue"><h2>{T.titulo}</h2><p className="titular-fue">{titular}</p>
    <dl className="datos"><Dato n={T.marcha} v={crono(x.marcha)} /><Dato n={T.mediaM} v={km1(x.velMarcha)} u="km/h" /><Dato n={T.parado} v={crono(x.parado)} /><Dato n={obj ? T.totalP(crono(obj)) : T.total} v={crono(x.total)} /></dl>
    <dl className="datos segunda">
      {hay(x.fc) ? <Dato n={`${T.pulso}. ${T.max(ent(x.fcMax))}`} v={ent(x.fc)} u="lpm" /> : hay(we?.med) && <Dato n={`${T.pulso} (WHOOP)${hay(we?.max) ? `. ${T.max(ent(we.max))}` : ''}`} v={ent(we.med)} u="lpm" />}
      {hay(x.w) && <Dato n={T.vatios} v={ent(x.w)} u="W" />}{hay(x.wNorm) && <Dato n={T.norm} v={ent(x.wNorm)} u="W" />}{hay(x.cad) && <Dato n={T.cad} v={ent(x.cad)} u="rpm" />}{hay(h.carga) && <Dato n={T.carga} v={ent(h.carga)} />}
      {hay(we?.esf) && <Dato n={T.esfuerzo} v={km1(we.esf)} />}{hay(wd?.r?.p) && <Dato n={T.rec} v={ent(wd.r.p)} u="%" />}{hay(wd?.s?.dur) && <Dato n={T.sueno} v={horasMin(wd.s.dur * 60)} u="h" />}
    </dl>
    {claves.length > 0 && <ul className="frases">{claves.map((c) => <li key={c}>{c}</li>)}</ul>}
    {x.curva && <Curva titulo={oficial ? T.curvaO : T.curva} c={x.curva} fin={r.distanciaKm} cur={km} onCur={onKm} />}
    <p className="ayuda">{s.ejemplo ? `${t.inicio.ejemplo}. ` : dev ? `${T.de(dev)} ` : ''}{obj ? T.nota : T.sinObj}</p>
    <Link className="b sec" to={`/salida/${s.id}`}>{T.ver}</Link></section>;
}
