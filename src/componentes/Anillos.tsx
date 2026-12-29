import { t } from '../i18n/es';
import { ent } from '../lib/formato';
import { useAnillos } from '../lib/salud';
import { Dato } from './Dato';
const T = t.anillos;
/** Los anillos de Apple de hoy. El dibujo lo hace el iPhone con el componente oficial: sus normas no dejan imitarlo ni cambiarlo. */
export function Anillos() {
  const a = useAnillos()?.hoy; if (!a) return null; const de = (x: number, m: number) => (m > 0 ? T.de(ent(m)) : '');
  return <section className="bloque anillos"><h2>{T.titulo}</h2><div>{a.dibujo && <img src={`data:image/png;base64,${a.dibujo}`} width={150} height={150} alt={T.alt(ent(a.mov), ent(a.eje), ent(a.pie))} />}<dl className="datos"><Dato n={T.mov + de(a.mov, a.movMeta)} v={ent(a.mov)} u="kcal" /><Dato n={T.eje + de(a.eje, a.ejeMeta)} v={ent(a.eje)} u="min" /><Dato n={T.pie + de(a.pie, a.pieMeta)} v={ent(a.pie)} u="h" /></dl></div><p className="ayuda">{T.nota}</p></section>;
}
