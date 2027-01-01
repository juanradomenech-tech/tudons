import { t } from '../i18n/es';
import { vivos, type Comentario } from '../lib/comentarios';
const T = t.comentarios;
/** Lo que ha ido contando a Tudons de esta salida o de este evento. */
export const Comentarios = ({ l, onQuita }: { l: Comentario[] | undefined; onQuita: (t: number) => void }) => <ul className="coms">{vivos(l).map((c) => <li key={c.t}><p>{c.x}</p><small>{new Intl.DateTimeFormat(t.local, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(c.t)}</small><button type="button" onClick={() => onQuita(c.t)}>{T.quitar}</button></li>)}</ul>;
