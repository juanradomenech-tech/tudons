import { useEffect, useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { repartoCien } from '@tudons/core';
import { t } from '../i18n/es';
import { ent, horasMin } from '../lib/formato';
import { histogramas, reparto, type Histo, type Tres } from '../lib/intensidad';
import { deducir } from '../lib/salidas';
import type { Cargas } from './Forma';
import { deIntensidad } from '../lib/frases';
import { useAncho } from './Perfil';
const T = t.intens, N = { semana: 12, mes: 24 }, IZ = 38, CAB = 34, A1 = 150, A2 = 80, SEP = 26, NIV = ['suave', 'medio', 'fuerte'] as const, h = (s: number) => `${horasMin(s)} h`;
const ejes = (m: number) => { const p = [0.25, 0.5, 1, 2, 5, 10, 20, 50].find((x) => m / x <= 3) ?? 100; return Array.from({ length: Math.max(1, Math.ceil(m / p)) + 1 }, (_, i) => i * p); };

/** Cuánto se rueda suave, medio y fuerte. Los segundos por vatio se calculan una vez y se guardan en el dispositivo. */
export function Intensidad({ c: { ss, yo } }: { c: Cargas }) {
  const ref = useMemo(() => { if (!ss || !yo) return null; const d = deducir([...ss]); return { w: yo.ftp || d.aparato.ftp || d.ftp, fc: yo.fcMax || d.aparato.fcMax || d.fcMax }; }, [ss, yo]);
  const hayW = !!ref?.w && ss!.some((s) => !Number.isNaN(s.resumen.wMedia)), hayFc = !!ref?.fc && ss!.some((s) => !Number.isNaN(s.resumen.fcMedia));
  return !ss || (!hayW && !hayFc) ? null : <Grafico ss={ss} refs={ref!} hay={{ w: hayW, fc: hayFc }} />;
}
function Grafico({ ss, refs, hay }: { ss: NonNullable<Cargas['ss']>; refs: { w: number | null; fc: number | null }; hay: { w: boolean; fc: boolean } }) {
  const [modo, setModo] = useState<'semana' | 'mes'>('mes'), [k, setK] = useState<'w' | 'fc'>(hay.w ? 'w' : 'fc'), [sel, setSel] = useState<number | null>(null), [m, setM] = useState<Map<string, Histo>>(new Map()), [faltan, setFaltan] = useState(0), [ancho, w] = useAncho();
  const cols = useMemo(() => { const a = new Date(), ini = (q: number) => (modo === 'mes' ? new Date(a.getFullYear(), a.getMonth() - q, 1) : new Date(a.getFullYear(), a.getMonth(), a.getDate() - ((a.getDay() + 6) % 7) - 7 * q)).getTime() / 1000, prim = Math.min(...ss.map((s) => s.inicio)); return Array.from({ length: N[modo] }, (_, q) => ({ ini: ini(q), fin: ini(q - 1) })).filter((x) => x.fin > prim).reverse(); }, [ss, modo]);
  const dentro = useMemo(() => ss.filter((s) => s.inicio >= cols[0].ini).sort((a, b) => b.inicio - a.inicio), [ss, cols]);
  useEffect(() => { let vivo = true; histogramas(dentro, (x, f) => { setM(x); setFaltan(f); }, () => vivo).catch(() => { if (vivo) setFaltan(0); }); return () => { vivo = false; }; }, [dentro]);
  const l = useMemo(() => cols.map((c) => { const v: Tres = [0, 0, 0]; let sin = 0; for (const s of dentro) { if (s.inicio < c.ini || s.inicio >= c.fin) continue; const x = m.get(s.id), r = x && reparto(x, k, refs[k]!); if (r && r[0] + r[1] + r[2] > 0) r.forEach((q, j) => { v[j] += q; }); else sin++; } return { ...c, v, sin, tot: v[0] + v[1] + v[2] }; }), [cols, dentro, m, k, refs]);
  const i = Math.min(sel ?? l.length - 1, l.length - 1), act = l[i], pc = act.tot ? repartoCien([...act.v]) : null, f = (s: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, o).format(s * 1000), larga = (c: { ini: number; fin: number }) => (modo === 'mes' ? f(c.ini, { month: 'long', year: 'numeric' }) : t.forma.del(f(c.ini, { day: 'numeric', month: 'short' }), f(c.fin - 1, { day: 'numeric', month: 'short' })));
  const paso = (w - IZ) / l.length, an = Math.max(3, Math.min(56, paso * 0.72)), H = CAB + A1 + SEP + CAB + A2 + 24, y1 = CAB + A1, y2 = y1 + SEP + CAB + A2, e1 = ejes(Math.max(...l.map((x) => x.tot)) / 3600), e2 = ejes(Math.max(...l.map((x) => x.v[2])) / 3600), Y = (s: number) => y1 - (s / 3600 / e1[e1.length - 1]) * A1, Z = (s: number) => y2 - (s / 3600 / e2[e2.length - 1]) * A2;
  const pon = (x: number) => setSel(Math.max(0, Math.min(l.length - 1, x))), mover = (e: PointerEvent<SVGSVGElement>) => { const q = e.currentTarget.getBoundingClientRect(); pon(Math.floor((e.clientX - q.left - IZ) / paso)); }, tecla = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); pon(i + d); } };
  const fr = modo === 'mes' && !faltan ? deIntensidad(l) : null, cada = modo === 'semana' ? (paso > 36 ? 1 : 2) : paso > 34 ? 1 : 3, rot = (c: { ini: number }, q: number) => { const d = new Date(c.ini * 1000); if (modo === 'semana') return (l.length - 1 - q) % cada ? '' : `${d.getDate()}/${d.getMonth() + 1}`; return d.getMonth() % cada ? '' : `${f(c.ini, { month: 'short' })}${d.getMonth() === 0 ? ` ${String(d.getFullYear()).slice(2)}` : ''}`; }, eje = (q: number) => String(q).replace('.', ',');
  return <section className="bloque mes-c intens"><h2>{T.titulo}</h2>{fr && <p className="frase">{T.frase(fr.pc, h(fr.seg), fr.antes && { pc: fr.antes.pc, h: h(fr.antes.seg) }, k)}</p>}<p className="ayuda">{k === 'w' ? T.queW(ent(refs.w! * 0.75), ent(refs.w! * 1.05)) : T.queFc(ent(refs.fc! * 0.7), ent(refs.fc! * 0.8))}</p>
    <div className="in-bot"><div className="elige" role="group" aria-label={t.forma.agrupa}>{(['semana', 'mes'] as const).map((x) => <button key={x} aria-pressed={modo === x} onClick={() => { setModo(x); setSel(null); }}>{t.forma.por[x]}</button>)}</div>{hay.w && hay.fc && <div className="elige" role="group" aria-label={T.segun}>{(['w', 'fc'] as const).map((x) => <button key={x} aria-pressed={k === x} onClick={() => setK(x)}>{T.k[x]}</button>)}</div>}</div>
    {faltan > 0 && <p className="ayuda" role="status">{T.leyendo(faltan)}</p>}
    <div className="mc-dia"><b>{larga(act)}</b><span>{act.tot ? T.total(h(act.tot)) : T.vacio}{act.sin > 0 && !faltan ? `. ${T.sin(act.sin, k)}` : ''}</span></div>
    <div ref={ancho} className="lienzo">{w > 0 && <svg width={w} height={H} role="slider" tabIndex={0} aria-label={T.titulo} aria-valuemin={1} aria-valuemax={l.length} aria-valuenow={i + 1} aria-valuetext={`${larga(act)}. ${NIV.map((n, j) => `${T.n[n]}: ${h(act.v[j])}${pc ? `, ${pc[j]} %` : ''}`).join('. ')}`} onKeyDown={tecla} onPointerDown={mover} onPointerMove={(e) => { if (e.pointerType === 'mouse' || e.buttons) mover(e); }}>
      <rect x={IZ + i * paso} y={CAB - 4} width={paso} height={y2 - CAB + 8} className="m-sel" />
      <text x={0} y={CAB - 13} className="mc-n">{T.horas}</text>{e1.map((q) => <g key={q}><line x1={IZ} x2={w} y1={Y(q * 3600)} y2={Y(q * 3600)} className="g-reja" /><text x={0} y={Y(q * 3600) + 4} className="eje">{eje(q)}</text></g>)}
      <text x={0} y={y2 - A2 - 13} className="mc-n">{T.soloF}</text>{e2.map((q) => <g key={q}><line x1={IZ} x2={w} y1={Z(q * 3600)} y2={Z(q * 3600)} className="g-reja" /><text x={0} y={Z(q * 3600) + 4} className="eje">{eje(q)}</text></g>)}
      {l.map((c, q) => { const x = IZ + q * paso + (paso - an) / 2; let ac = 0; return <g key={c.ini} className={q === i ? '' : 'otra'}>{c.v.map((s, j) => { if (!s) return null; const a = Y(ac), b = Y((ac += s)); return <rect key={j} data-i={NIV[j]} x={x} y={b + 0.75} width={an} height={Math.max(1, a - b - 1.5)} rx={Math.min(3, an / 4)} />; })}{c.v[2] > 0 && <rect data-i="fuerte" x={x} y={Z(c.v[2])} width={an} height={Math.max(1.5, y2 - Z(c.v[2]))} rx={Math.min(3, an / 4)} />}</g>; })}
      {l.map((c, q) => rot(c, q) && <text key={c.ini} x={IZ + (q + 0.5) * paso} y={H - 4} textAnchor="middle" className={q === i ? 'eje m-act' : 'eje'}>{rot(c, q)}</text>)}</svg>}</div>
    <p className="pa-f in-f">{NIV.map((n, j) => <span key={n} data-i={n}><i />{T.n[n]}{pc && <><b>{h(act.v[j])}</b><small>{pc[j]} %</small></>}</span>)}</p>
    <p className="ayuda">{T.nota[k]}</p></section>;
}
