import { useMemo, useState } from 'react';
import { t } from '../i18n/es';
import { diaLocal, ent, hoyIso } from '../lib/formato';
import { diasOrdenados, mediaDe, type DatosWhoop } from '../lib/whoop';
import { Tendencia } from './Tendencia';
const T = t.pulsoR, DIA = 864e5;
/** El pulso en reposo de cada noche, según WHOOP. Su API no da la curva de la noche, solo esta cifra. */
export function PulsoReposo({ w }: { w: DatosWhoop }) {
  const [cur, setCur] = useState<number | null>(null), x = useMemo(() => {
    const d = diasOrdenados(w).filter((q) => q.r?.rep && (q.s?.fin ?? q.c?.ini)), hasta = Date.now(), p = d.map((q) => ({ t: q.s?.fin ?? q.c!.ini!, v: q.r!.rep! })).filter((q) => q.t > hasta - 30 * DIA); if (p.length < 7) return null; const u = p[0];
    const media = mediaDe(d.slice(1, 31), (q) => q.r?.rep); return media === null ? null : { p, hasta, media, hoy: diaLocal(u.t / 1000) === hoyIso() ? u.v : null };
  }, [w]);
  if (!x) return null;
  return <div className="pulso-r"><h3>{T.titulo}</h3>{x.hoy !== null && <p className="frase">{T.frase(ent(x.hoy), Math.round(x.hoy) - Math.round(x.media), ent(x.media))}</p>}<div className="graficas tendencias"><Tendencia titulo={T.serie} unidad="lpm" p={x.p} desde={x.hasta - 30 * DIA} hasta={x.hasta} texto={ent} cur={cur} onCur={setCur} conFechas raya={x.media} /></div><p className="ayuda">{T.nota}</p></div>;
}
