import { useMemo } from 'react';
import type { Recorrido } from '@tudons/core';

/** Dibujo del recorrido visto desde arriba, como en juanradomenech.com/ciclista. */
export function Trazo({ r }: { r: Pick<Recorrido, 'km' | 'lat' | 'lon' | 'esBucle'> }) {
  const { d, vb, ini, fin } = useMemo(() => {
    const kx = Math.cos((r.lat[0] * Math.PI) / 180), n = r.km.length, paso = Math.max(1, Math.floor(n / 500));
    const p = r.km.flatMap((_, i) => (i % paso === 0 || i === n - 1 ? [[r.lon[i] * kx, -r.lat[i]]] : []));
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
    const k = 280 / Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0, 1e-9), s = p.map(([x, y]) => [(x - x0) * k, (y - y0) * k]);
    const w = (Math.max(...xs) - x0) * k, h = (Math.max(...ys) - y0) * k;
    return { d: 'M' + s.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L'), vb: `-18 -18 ${(w + 36).toFixed(1)} ${(h + 36).toFixed(1)}`, ini: s[0], fin: s[s.length - 1] };
  }, [r]);
  return (
    <svg className="trazo" viewBox={vb} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <path d={d} className="ruta-sombra" /><path d={d} className="ruta-linea" />
      {!r.esBucle && <circle cx={fin[0]} cy={fin[1]} r="5.6" className="ruta-fin" />}
      <circle cx={ini[0]} cy={ini[1]} r="7.2" className="ruta-inicio" />
    </svg>
  );
}
