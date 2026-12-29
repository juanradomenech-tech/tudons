import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { enKm, pendienteEn, type PuntoRecorrido, type Recorrido } from '@tudons/core';
import { t } from '../i18n/es';
import { ent, km1, pct } from '../lib/formato';
import { LEYENDA, nivel } from '../lib/pendientes';
import { IconoTipo } from './Iconos';

export function useAncho() {
  const ref = useRef<HTMLDivElement>(null), [w, setW] = useState(0);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width))); o.observe(ref.current!); return () => o.disconnect(); }, []);
  return [ref, w] as const;
}

function useSilueta(r: Recorrido, w: number, h: number, arriba: number) {
  return useMemo(() => {
    if (!w || !r.ele.length) return null;
    const min = r.ele.reduce((a, b) => Math.min(a, b)), max = r.ele.reduce((a, b) => Math.max(a, b)), rango = Math.max(120, max - min);
    const y = (z: number) => arriba + (h - arriba) * (1 - 0.1 - (0.9 * (z - min)) / rango), x = (k: number) => (k / r.distanciaKm) * w;
    const paso = Math.max(0.1, r.distanciaKm / (w / 2));
    const tramos: { d: string; n: number }[] = [];
    let act: string[] = [], n = -1, x0 = 0;
    const cierra = (xf: number) => { if (act.length > 1) tramos.push({ n, d: `M${x0.toFixed(1)},${h}L${act.join('L')}L${xf.toFixed(1)},${h}Z` }); };
    let linea = '';
    for (let k = 0; ; k = Math.min(r.distanciaKm, k + paso)) {
      const px = x(k), pt = `${px.toFixed(1)},${y(enKm(r, k).ele!).toFixed(1)}`, m = nivel(pendienteEn(r, k + paso / 2, Math.max(0.4, paso * 2))!);
      linea += (linea ? 'L' : 'M') + pt;
      if (m !== n) { act.push(pt); if (n >= 0) cierra(px); act = [pt]; n = m; x0 = px; } else act.push(pt);
      if (k >= r.distanciaKm) { cierra(px); break; }
    }
    return { tramos, linea, x, y, min, max };
  }, [r, w, h, arriba]);
}

/** Silueta pequeña, sin interacción, para la lista de eventos. */
export function Silueta({ r, alto }: { r: Recorrido; alto: number }) {
  const [ref, w] = useAncho(), s = useSilueta(r, w, alto, 0);
  return <div ref={ref} style={{ height: alto }} aria-hidden="true">{s && <svg width={w} height={alto}>{s.tramos.map((a, i) => <path key={i} d={a.d} className={`n${a.n}`} />)}</svg>}</div>;
}

interface Props { r: Recorrido; puntos: PuntoRecorrido[]; km: number | null; onKm: (km: number | null) => void; marcha?: { km: number; viejo: boolean } | null; onPunto: (p: PuntoRecorrido) => void; /** Se dibuja pegado debajo, con el mismo ancho. */ pie?: ReactNode; /** Añade algo a la lectura de cada kilómetro. */ lee?: (km: number) => string; /** Hora a la que se pasa por cada kilómetro, si hay objetivo. */ hora?: (km: number) => string; /** Tiempo desde la salida hasta cada kilómetro. */ lleva?: (km: number) => string }
/** Separa los pines que se pisarían, sin sacarlos del lienzo. */
function separar(xs: number[], w: number) {
  const D = 37, M = 17, p = xs.map((x) => Math.max(M, Math.min(w - M, x)));
  if ((p.length - 1) * D > w - 2 * M) return p;
  for (let i = 1; i < p.length; i++) p[i] = Math.max(p[i], p[i - 1] + D);
  for (let i = p.length - 1, max = w - M; i >= 0; i--, max = p[i + 1] - D) p[i] = Math.min(p[i], max);
  return p;
}
export function Perfil(p: Props) { return p.r.ele.length ? <ConAltitud {...p} /> : <><p className="aviso">{t.evento.sinAltitud}</p>{p.pie}</>; }
function ConAltitud({ r, puntos, km, onKm, marcha, onPunto, pie, lee, hora, lleva }: Props) {
  const [ref, w] = useAncho(), H = w > 700 ? 250 : 200, TOPE = 46, s = useSilueta(r, w, H, TOPE);
  const mover = (e: PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(); onKm(Math.max(0, Math.min(r.distanciaKm, ((e.clientX - b.left) / b.width) * r.distanciaKm))); };
  const tecla = (e: KeyboardEvent) => {
    const d = ({ ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5, PageUp: 5, PageDown: -5 } as Record<string, number>)[e.key];
    const v = e.key === 'Home' ? 0 : e.key === 'End' ? r.distanciaKm : d ? (km ?? 0) + d : null;
    if (v !== null) { e.preventDefault(); onKm(Math.max(0, Math.min(r.distanciaKm, v))); }
  };
  const val = km === null ? null : { alt: enKm(r, km).ele!, p: pendienteEn(r, km)! };
  const paso = [1, 2, 5, 10, 20, 25, 50, 100, 200].find((p) => (r.distanciaKm / p) * 46 < w) ?? 500;
  const pines = s ? separar(puntos.map((p) => s.x(p.km)), w) : [];
  // Los nombres no se escriben sobre el perfil: cada pin lleva su icono y abre su punto.
  return (
    <div className="perfil">
      <p className="lectura" aria-live="off">{val ? <><b>km {km1(km!)}</b><span>{t.evento.altitud(ent(val.alt))}</span><span>{pct(val.p)}</span>{lleva && <span>{t.evento.lleva(lleva(km!))}</span>}{lee ? <span>{lee(km!)}</span> : hora && <span>{t.evento.aLas(hora(km!))}</span>}</> : <span>{t.evento.perfilAyuda}</span>}</p>
      <div ref={ref} className="lienzo">
        {s && <svg width={w} height={H + (lleva && hora ? 58 : hora ? 42 : 22)} role="slider" tabIndex={0} aria-label={t.evento.perfil} aria-valuemin={0} aria-valuemax={Math.round(r.distanciaKm)} aria-valuenow={Math.round(km ?? 0)}
          aria-valuetext={val ? t.evento.perfilLeido(km1(km!), ent(val.alt), pct(val.p)) : t.evento.perfilAyuda}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); mover(e); }} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }} onKeyDown={tecla}>
          {s.tramos.map((a, i) => <path key={i} d={a.d} className={`n${a.n}`} />)}
          <path d={s.linea} className="cresta" />
          {Array.from({ length: Math.floor(r.distanciaKm / paso) + 1 }, (_, i) => i * paso).map((k) => <text key={k} x={k === 0 ? 5 : s.x(k)} y={H + 16} textAnchor={k === 0 ? 'start' : s.x(k) > w - 14 ? 'end' : 'middle'} className="eje">{k}{k === 0 ? ' km' : ''}</text>)}
          {lleva && Array.from({ length: Math.floor(r.distanciaKm / paso) + 1 }, (_, i) => i * paso).map((k) => <text key={k} x={k === 0 ? 5 : s.x(k)} y={H + 34} textAnchor={k === 0 ? 'start' : s.x(k) > w - 17 ? 'end' : 'middle'} className="eje-l">{lleva(k)}</text>)}
          {hora && Array.from({ length: Math.floor(r.distanciaKm / paso) + 1 }, (_, i) => i * paso).map((k) => <text key={k} x={k === 0 ? 5 : s.x(k)} y={H + (lleva ? 51 : 34)} textAnchor={k === 0 ? 'start' : s.x(k) > w - 17 ? 'end' : 'middle'} className="eje-h">{hora(k)}</text>)}
          {puntos.map((p, i) => <line key={p.id} x1={pines[i]} x2={s.x(p.km)} y1={34} y2={s.y(enKm(r, p.km).ele!)} className="hilo" />)}
          {km !== null && <g className="cursor"><line x1={s.x(km)} x2={s.x(km)} y1={TOPE - 6} y2={H} /><circle cx={s.x(km)} cy={s.y(val!.alt)} r={5} /></g>}
          {marcha && <circle cx={s.x(marcha.km)} cy={s.y(enKm(r, marcha.km).ele!)} r={9} className={`ciclista${marcha.viejo ? ' viejo' : ''}`} />}
        </svg>}
        {s && puntos.map((p, i) => <button key={p.id} className="pin" style={{ left: pines[i] }} onClick={() => onPunto(p)} aria-label={`${p.nombre}, km ${km1(p.km)}`}><IconoTipo tipo={p.tipo} /></button>)}
      </div>
      {pie}
      <p className="leyenda">{lleva && <span>{t.evento.notaEje}</span>}<span><i className="n0" />{t.evento.llano}</span>{LEYENDA.slice(1).map((x, i) => <span key={x}><i className={`n${i + 1}`} />{x}</span>)}</p>
    </div>
  );
}
