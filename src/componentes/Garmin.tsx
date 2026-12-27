import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/es';
import { horaLocal } from '../lib/formato';
import { cargarGarmin, type EstadoGarmin, type FichaGarmin } from '../lib/garmin';
import { enCola } from '../lib/cuenta';
import { useSesion } from '../lib/sesion';
const T = t.salidas.garmin;
/** Solo aparece si la cuenta tiene Garmin conectado. Carga las salidas que falten del periodo elegido. */
export function Garmin({ alCambiar, desde, hasta }: { alCambiar: () => void; desde: number; hasta: number }) {
  const { n, uid } = useSesion(), [est, setEst] = useState<EstadoGarmin | null>(null), [fichas, setFichas] = useState<Record<string, FichaGarmin> | null>(null), [va, setVa] = useState<[number, number] | null>(null), [mal, setMal] = useState(false), cambio = useRef(alCambiar); cambio.current = alCambiar;
  useEffect(() => { if (!n || !uid) return; const a = n.oir<EstadoGarmin>(`garmin/${uid}/estado`, setEst, () => {}), b = n.oir<Record<string, FichaGarmin>>(`garmin/${uid}/salidas`, setFichas, () => {}); return () => { a(); b(); }; }, [n, uid]);
  useEffect(() => {
    if (!n || !uid || !fichas) return; let vivo = true;
    // Una sola carga a la vez, aunque lleguen avisos seguidos mientras el servidor trae el historial.
    const h = setTimeout(() => { enCola(async () => { if (!vivo) return; setMal(false); try { const c = await cargarGarmin(n, uid, fichas, desde, hasta, (i, m) => { if (vivo) setVa([i + 1, m]); if (i && i % 5 === 0) cambio.current(); }, () => vivo); if (c) cambio.current(); } catch { if (vivo) setMal(true); } if (vivo) setVa(null); }); }, 800);
    return () => { vivo = false; clearTimeout(h); };
  }, [n, uid, fichas, desde, hasta]);
  if (!est && !fichas) return null;
   return <div className="garmin"><span role="status">{va ? T.trae(va[0], va[1]) : est?.error ? T.e[est.error] : est && !est.completo ? T.preparando : est ? T.alDia(horaLocal(est.ultima / 1000)) : ''}</span>{mal && <span className="error" role="alert">{T.sinRed}</span>}</div>;
}
