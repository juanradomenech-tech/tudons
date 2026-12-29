import { useState, type ReactNode } from 'react';
import { t } from '../i18n/es';
import type { Plan, Que } from '../lib/comida';
import { ent, horasMin, km1 } from '../lib/formato';
import { useAncho } from './Perfil';
const T = t.comida;
type Cosa = Que | 'bidon' | 'fuente';
const D: Record<Cosa, string> = {
  bidon: 'M9 3h6M10 3v3l-2 3v11a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V9l-2-3V3M8 13h8', fuente: 'M3 9h10a5 5 0 0 1 5 5v1h-4v-1a1 1 0 0 0-1-1H3ZM8 9V5M5 5h6M16 18c-1.4 1.7-1.4 3 0 3s1.4-1.3 0-3Z',
  platano: 'M6.5 2.5 5 3.2C3 11 7 20.5 17 21c2 .1 3.6-.6 3.5-1.6-.1-.9-1-1-2-1.3C11.5 16.3 8.5 11 7.6 4.8ZM8.5 8c-.3 5 3 9.5 8 11', barrita: 'M4 8.5h16a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1ZM8 8.5v7M12 8.5v7M16 8.5v7', gel: 'M8 8h8l1.5 12a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1ZM10 8V4h4v4M10 14h4',
};
export const IconoComida = ({ c }: { c: Cosa }) => <svg viewBox="0 0 24 24" width={26} height={26} aria-hidden="true" className="co-s" data-c={c}><path d={D[c]} /></svg>;
interface Pieza { km: number; seg: number; c: Cosa; tx: string; lee: string }
/** Las que se pisarían se juntan en una, con cuántas son. */
function juntar(l: Pieza[], X: (km: number) => number, w: number) { const r: { x: number; l: Pieza[] }[] = [], M = 23, S = 46; for (const p of l) { const x = Math.max(M, Math.min(w - M, X(p.km))), u = r[r.length - 1]; if (u && x - u.x < S) u.l.push(p); else r.push({ x, l: [p] }); } return r; }
/** Pegada al perfil y con su escala: a qué hora beber y comer, qué y cuánto. */
export function FranjaComida({ p, dist, hora, km, onKm, children }: { children?: ReactNode; p: Plan; dist: number; hora: (seg: number) => string; km: number | null; onKm: (km: number) => void }) {
  const [ref, w] = useAncho(), [sel, setSel] = useState<string | null>(null), X = (k: number) => (k / dist) * w, liq = T.liquido[p.gl > 0 ? 'bebida' : p.nal > 0 ? 'sales' : 'agua'];
  const bebe: Pieza[] = [...p.sorbos.map((s) => ({ km: s.km, seg: s.seg, c: 'bidon' as const, tx: `${ent(s.ml)} ml`, lee: T.leeBebe(ent(s.ml), liq, Math.round((p.nal * s.ml) / 10000) * 10) })), ...p.rellenos.map((r) => ({ km: r.km, seg: r.seg, c: 'fuente' as const, tx: T.llena, lee: T.leeLlena(ent(r.ml), r.nombre) }))].sort((a, b) => a.seg - b.seg);
  const come: Pieza[] = p.tomas.map((x) => ({ km: x.km, seg: x.seg, c: x.que, tx: `${x.g} g`, lee: T.leeCome(T.que[x.que], x.g) }));
  const fila = (id: string, nombre: string, l: Pieza[], nada?: ReactNode) => <div className="co-f" role="group" aria-label={nombre}><span className="co-n">{nombre}</span>{l.length ? <div className="co-r">{juntar(l, X, w).map((g) => { const k = `${id}${g.l[0].seg}`, f = g.l.find((q) => q.c === 'fuente'), c = f ?? g.l[0], dice = g.l.map((q) => T.lee(horasMin(q.seg), hora(q.seg), km1(q.km), q.lee)).join(' '); return <button key={k} className="co-i" style={{ left: g.x }} aria-pressed={sel === dice} aria-label={dice} onClick={() => { setSel(sel === dice ? null : dice); onKm(g.l[0].km); }}><b>{horasMin(c.seg)}</b><span><IconoComida c={c.c} />{g.l.length > 1 && !f && <i>×{g.l.length}</i>}</span><small>{c.tx}</small></button>; })}</div> : <p>{nada}</p>}</div>;
  const usa = [...new Set([...bebe, ...come].map((x) => x.c))];
  return <><div ref={ref} className="lienzo franja co">{w > 0 && <>{km !== null && <i className="co-c" style={{ left: X(km) }} />}{fila('b', T.beber, bebe, T.nadaBeber)}{fila('c', T.comer, come, p.gh ? T.soloBebida : T.nadaComer)}</>}</div>{children}
    <p className="fr-ley co-ley" role="status">{sel ? <span className="co-sel">{sel}</span> : <>{usa.map((c) => <span key={c}><IconoComida c={c} />{c === 'bidon' ? liq.charAt(0).toUpperCase() + liq.slice(1) : c === 'fuente' ? T.llena : T.que[c]}</span>)}{bebe.length > 0 && <span>{p.nal ? T.salSi(ent(p.nah)) : T.salNo}</span>}{bebe.length + come.length > 0 && <span>{T.toca}</span>}</>}</p></>;
}
