import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/es';
import { horaLocal } from '../lib/formato';
import { cargarGarmin, type EstadoGarmin, type FichaGarmin } from '../lib/garmin';
import { useSesion } from '../lib/sesion';
const T = t.salidas.garmin, DIAS = 90;
/** Solo aparece si la cuenta tiene Garmin conectado. Las salidas se cargan solas al abrir la pantalla. */
export function Garmin({ alCambiar }: { alCambiar: () => void }) {
  const { n, uid } = useSesion(), [est, setEst] = useState<EstadoGarmin | null>(null), [fichas, setFichas] = useState<Record<string, FichaGarmin> | null>(null), [dias, setDias] = useState(DIAS), [va, setVa] = useState<[number, number] | null>(null), [mal, setMal] = useState(false), cambio = useRef(alCambiar); cambio.current = alCambiar;
  useEffect(() => { if (!n || !uid) return; const a = n.oir<EstadoGarmin>(`garmin/${uid}/estado`, setEst, () => {}), b = n.oir<Record<string, FichaGarmin>>(`garmin/${uid}/salidas`, setFichas, () => {}); return () => { a(); b(); }; }, [n, uid]);
  useEffect(() => {
    if (!n || !uid || !fichas) return; let vivo = true;
    // Una sola carga a la vez, aunque lleguen avisos seguidos mientras el servidor trae el historial.
    const h = setTimeout(() => { cola = cola.then(async () => { if (!vivo) return; setMal(false); try { const c = await cargarGarmin(n, uid, fichas, Date.now() - dias * 864e5, (i, m) => { if (vivo) setVa([i + 1, m]); if (i && i % 5 === 0) cambio.current(); }, () => vivo); if (c) cambio.current(); } catch { if (vivo) setMal(true); } if (vivo) setVa(null); }); }, 800);
    return () => { vivo = false; clearTimeout(h); };
  }, [n, uid, fichas, dias]);
  if (!est && !fichas) return null;
  const hayAntes = Object.values(fichas ?? {}).some((f) => f.fit && f.inicio && f.inicio < Date.now() - dias * 864e5);
  return <div className="garmin"><span role="status">{va ? T.trae(va[0], va[1]) : est?.error ? T.e[est.error] : est && !est.completo ? T.preparando : est ? T.alDia(horaLocal(est.ultima / 1000)) : ''}</span>{mal && <span className="error" role="alert">{T.sinRed}</span>}{hayAntes && !va && <button className="b texto" onClick={() => setDias(dias + DIAS)}>{T.anteriores}</button>}</div>;
}
let cola: Promise<void> = Promise.resolve();
