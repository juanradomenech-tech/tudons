import { useState } from 'react';
import { t } from '../i18n/es';
import { diaLargo } from '../lib/formato';
import { sinVatios } from '../lib/frases';
import type { DatosWhoop } from '../lib/whoop';
import type { Cargas } from './Forma';
const T = t.avisos, CLAVE = 'tudons-avisos', visto = (): string[] => { try { return JSON.parse(localStorage.getItem(CLAVE) ?? '[]'); } catch { return []; } };
/** Datos que han dejado de llegar. Cada aviso se cierra una vez y vuelve solo si pasa de nuevo. */
export function Avisos({ c: { ss }, w }: { c: Cargas; w?: DatosWhoop | null }) {
  const [ya, setYa] = useState(visto), v = ss && sinVatios(ss), ult = Math.max(0, ...Object.values(w?.dias ?? {}).map((d) => d.s?.fin ?? 0)), l: { id: string; tx: string }[] = [];
  if (v) l.push({ id: `w-${v.id}`, tx: T.vatios(v.n) }); if (w?.estado && ult && Date.now() - ult > 40 * 36e5) l.push({ id: `n-${ult}`, tx: T.noche(diaLargo(ult)) });
  const quedan = l.filter((x) => !ya.includes(x.id)); if (!quedan.length) return null;
  const cierra = (id: string) => { const n = [...ya, id].slice(-20); setYa(n); try { localStorage.setItem(CLAVE, JSON.stringify(n)); } catch { /* sin espacio */ } };
  return <div className="avisos" role="status">{quedan.map((x) => <p key={x.id}><span>{x.tx}</span><button onClick={() => cierra(x.id)}>{T.vale}</button></p>)}</div>;
}
