import { useMemo, type KeyboardEvent, type PointerEvent } from 'react';
import { indiceKm } from '@tudons/core';
import { t } from '../i18n/es';
import { ent, km1 } from '../lib/formato';
import { useAncho } from './Perfil';

interface Props { titulo: string; unidad: string; x: number[]; v: number[]; media: number; desdeCero?: boolean; cur: number | null; onCur: (x: number | null) => void; ejeX?: string; teclado?: boolean }
const ALTO = 92, SUP = 8;
/** Una medida por gráfica, todas con el mismo eje horizontal: nunca dos escalas juntas. */
export function Grafica({ titulo, unidad, x, v, media, desdeCero, cur, onCur, ejeX, teclado }: Props) {
  const [ref, w] = useAncho(), fin = x[x.length - 1];
  const g = useMemo(() => {
    if (!w || !fin) return null;
    // Media de los datos que caen en cada 3 px.
    const n = Math.max(20, Math.floor(w / 3)), su = new Float64Array(n), nu = new Float64Array(n);
    x.forEach((k, i) => { if (!Number.isNaN(v[i])) { const j = Math.min(n - 1, Math.floor((k / fin) * n)); su[j] += v[i]; nu[j]++; } });
    const m = Array.from(su, (a, j) => (nu[j] ? a / nu[j] : NaN)), hay = m.filter((a) => !Number.isNaN(a));
    if (!hay.length) return null;
    let a = desdeCero ? 0 : Math.min(...hay), b = Math.max(...hay);
    const paso = [5, 10, 20, 25, 50, 100, 200, 250, 500].find((p) => (b - a) / p <= 3) ?? 500;
    a = Math.floor(a / paso) * paso; b = Math.max(a + paso, Math.ceil(b / paso) * paso);
    const y = (z: number) => SUP + (ALTO - SUP) * (1 - (z - a) / (b - a));
    let d = '', area = '', ini = -1, ult = -9;
    // Los huecos muy cortos se unen; los largos se dejan sin línea.
    const cierra = () => { if (ini >= 0) area += `L${(((ult + 0.5) / n) * w).toFixed(1)},${ALTO}L${(((ini + 0.5) / n) * w).toFixed(1)},${ALTO}Z`; };
    m.forEach((z, j) => { if (Number.isNaN(z)) return; const p = `${(((j + 0.5) / n) * w).toFixed(1)},${y(z).toFixed(1)}`; if (j - ult > 4) { cierra(); ini = j; d += `M${p}`; area += `M${p}`; } else { d += `L${p}`; area += `L${p}`; } ult = j; });
    cierra();
    return { d, area, y, marcas: Array.from({ length: Math.round((b - a) / paso) + 1 }, (_, i) => a + i * paso), min: Math.min(...hay), max: Math.max(...hay) };
  }, [x, v, w, fin, desdeCero]);
  const pasoX = [1, 2, 5, 10, 20, 25, 50, 100, 200].find((p) => (fin / p) * 46 < w) ?? 500;
  const mover = (e: PointerEvent<SVGSVGElement>) => { const c = e.currentTarget.getBoundingClientRect(); onCur(Math.max(0, Math.min(fin, ((e.clientX - c.left) / c.width) * fin))); };
  const tecla = (e: KeyboardEvent) => { const d = ({ ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 } as Record<string, number>)[e.key], k = e.key === 'Home' ? 0 : e.key === 'End' ? fin : d ? (cur ?? 0) + (d * fin) / 100 : null; if (k !== null) { e.preventDefault(); onCur(Math.max(0, Math.min(fin, k))); } };
  const i = cur === null ? -1 : indiceKm(x, cur), z = i < 0 ? media : v[i];
  const texto = g ? t.analisis.leido(titulo, `${ent(media)} ${unidad}`, ent(g.min), ent(g.max)) : titulo;
  return (
    <section>
      <div className="g-cab"><h3>{titulo}</h3><b>{Number.isNaN(z) ? '–' : ent(z)}</b><small>{unidad}{i < 0 ? ` ${t.analisis.gMedia}` : ''}</small></div>
      <div ref={ref} className="lienzo">{g ? <svg width={w} height={ALTO + (ejeX ? 22 : 2)} {...(teclado ? { role: 'slider', tabIndex: 0, 'aria-valuemin': 0, 'aria-valuemax': Math.round(fin), 'aria-valuenow': Math.round(cur ?? 0), 'aria-valuetext': i < 0 ? texto : `${t.analisis.punto(km1(cur!))}: ${Number.isNaN(z) ? '–' : ent(z)} ${unidad}`, onKeyDown: tecla } : { role: 'img' })} aria-label={texto}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); mover(e); }} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }}>
        {g.marcas.map((m) => <line key={m} x1={0} x2={w} y1={g.y(m)} y2={g.y(m)} className="g-reja" />)}
        <path d={g.area} className="g-area" /><path d={g.d} className="g-linea" />
        {g.marcas.slice(1).map((m) => <text key={m} x={5} y={g.y(m) + 14} className="eje">{ent(m)}</text>)}
        {ejeX && Array.from({ length: Math.floor(fin / pasoX) + 1 }, (_, i) => i * pasoX).map((k) => <text key={k} x={k === 0 ? 5 : (k / fin) * w} y={ALTO + 17} textAnchor={k === 0 ? 'start' : (k / fin) * w > w - 14 ? 'end' : 'middle'} className="eje">{k}{k === 0 ? ` ${ejeX}` : ''}</text>)}
        {cur !== null && <g className="cursor"><line x1={(cur / fin) * w} x2={(cur / fin) * w} y1={0} y2={ALTO} />{!Number.isNaN(z) && <circle cx={(cur / fin) * w} cy={Math.max(5, Math.min(ALTO, g.y(z)))} r={4.5} />}</g>}
      </svg> : <div style={{ height: ALTO }} />}</div>
    </section>
  );
}
