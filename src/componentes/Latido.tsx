import { useMemo, useState } from 'react';
import { t } from '../i18n/es';
import { cambioLatidos, latidos } from '../lib/forma';
import type { DatosWhoop } from '../lib/whoop';
import { Que } from './Duda';
import type { Cargas } from './Forma';
import { Tendencia } from './Tendencia';
const T = t.latido, dos = (v: number) => v.toFixed(2).replace('.', ',');
/** Vatios por latido: una pista de la forma entre test y test, sin tener que ir a tope. */
export function Latido({ c: { ss }, w }: { c: Cargas; w?: DatosWhoop | null }) {
  const l = useMemo(() => latidos(ss ?? [], w), [ss, w]), [cur, setCur] = useState<number | null>(null), x = useMemo(() => cambioLatidos(l), [l]); if (l.length < 6) return null;
  const hasta = Date.now(), desde = Math.max(l[0].t - 864e5, hasta - 365 * 864e5);
  return <section className="bloque latido"><h2 className="con-q">{T.titulo}<Que k="latido" /></h2>{x && <p className="frase">{T.frase(dos(x.ahora), dos(x.antes), x.dif)}</p>}<div className="graficas tendencias"><Tendencia titulo={T.serie} unidad="W" p={l} desde={desde} hasta={hasta} texto={dos} cur={cur} onCur={setCur} conFechas /></div><p className="ayuda">{T.nota}</p></section>;
}
