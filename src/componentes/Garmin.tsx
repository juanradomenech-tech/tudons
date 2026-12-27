import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/es';
import { diaLocal, ent, fechaCorta, horaLocal } from '../lib/formato';
import { cargarGarmin, recuento, reintentarMalas, type EstadoGarmin, type FichaGarmin } from '../lib/garmin';
import { enCola } from '../lib/cuenta';
import { useSesion } from '../lib/sesion';
const T = t.salidas.garmin;
const CADA = 20_000;
type Cuenta = Awaited<ReturnType<typeof recuento>>;
/** Solo aparece si la cuenta tiene Garmin conectado. Carga las salidas del periodo elegido y dice cuántas faltan en total. */
export function Garmin({ alCambiar, desde, hasta, breve }: { alCambiar: () => void; desde: number; hasta: number; breve?: boolean }) {
  const { n, uid } = useSesion(), [est, setEst] = useState<EstadoGarmin | null>(null), [fichas, setFichas] = useState<Record<string, FichaGarmin> | null>(null), [todas, setTodas] = useState(0), [va, setVa] = useState<[number, number] | null>(null), [mal, setMal] = useState(false), [c, setC] = useState<Cuenta | null>(null), cambio = useRef(alCambiar); cambio.current = alCambiar;
  // Mientras el servidor trae el historial llega un aviso por salida: se juntan para no reiniciar la carga cada vez.
  useEffect(() => { if (!n || !uid) return; let ult: Record<string, FichaGarmin> | null = null, hubo = false, espera: ReturnType<typeof setTimeout> | undefined; const a = n.oir<EstadoGarmin>(`garmin/${uid}/estado`, setEst, () => {}), b = n.oir<Record<string, FichaGarmin>>(`garmin/${uid}/salidas`, (v) => { ult = v; if (!hubo) { hubo = true; setFichas(v); } else espera ??= setTimeout(() => { espera = undefined; setFichas(ult); }, CADA); }, () => {}); return () => { a(); b(); clearTimeout(espera); }; }, [n, uid]);
  useEffect(() => {
    if (!n || !uid || !fichas) return; let vivo = true; const cuenta = async () => { const r = await recuento(n, uid, fichas); if (vivo) setC(r); }; cuenta().catch(() => {});
    // Una sola carga a la vez, aunque lleguen avisos seguidos mientras el servidor trae el historial.
    const h = setTimeout(() => { enCola(async () => { if (!vivo) return; setMal(false); try { const k = await cargarGarmin(n, uid, fichas, todas ? 0 : desde, todas ? Infinity : hasta, (i, m) => { if (vivo) setVa([i + 1, m]); if (i && i % 10 === 0) cambio.current(); }, () => vivo); if (k) cambio.current(); await cuenta(); } catch { if (vivo) setMal(true); } if (vivo) setVa(null); }); }, 800);
    return () => { vivo = false; clearTimeout(h); };
  }, [n, uid, fichas, desde, hasta, todas]);
  if (!est && !fichas) return null;
  const estado = va ? T.trae(va[0], va[1]) : est?.error ? T.e[est.error] : est && !est.completo ? T.preparando : est ? T.alDia(horaLocal(est.ultima / 1000)) : '';
  if (breve) return va ? <div className="garmin"><span role="status">{estado}</span></div> : null;
  const total = est?.total ?? 0, llegan = Object.keys(fichas ?? {}).length;
  return <div className="garmin"><div>{c && <b>{total ? T.de(ent(c.aqui), ent(Math.max(total, llegan))) : T.hay(ent(c.aqui))}</b>}{c && total > 0 && <progress max={Math.max(total, llegan)} value={llegan - c.faltan} aria-label={T.barra} />}<span role="status">{estado}{!va && total > llegan && ` ${T.porLlegar(ent(total - llegan))}`}</span>{!!c?.borradas && <small>{T.borradas(c.borradas)}</small>}{!!c?.fuera.length && <details><summary>{T.fuera(c.fuera.length)}</summary><ul>{c.fuera.map((x) => <li key={x.id}>{x.inicio ? `${fechaCorta(diaLocal(x.inicio / 1000))}, ${horaLocal(x.inicio / 1000)}` : '–'}: {T.motivo[x.motivo] ?? T.motivo.otro}</li>)}</ul></details>}{mal && <span className="error" role="alert">{T.sinRed}</span>}</div>
    {c && !va && (c.faltan > 0 || c.fuera.some((x) => x.motivo !== 'sin-archivo')) && <button className="b sec" onClick={() => { reintentarMalas(); setTodas(todas + 1); }}>{c.faltan > 0 ? T.todas(ent(c.faltan)) : T.reintentar}</button>}</div>;
}
