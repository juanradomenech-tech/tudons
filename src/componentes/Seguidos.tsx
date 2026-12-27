import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../i18n/es';
import { fechaCorta } from '../lib/formato';
import { useSesion } from '../lib/sesion';
interface Fila { id: string; nombre: string; ciclista: string; fecha: string }
/** Eventos de otras personas a los que me han invitado. */
export function Seguidos() {
  const { n, uid } = useSesion(), [v, setV] = useState<Fila[]>([]);
  useEffect(() => {
    if (!n || !uid) { setV([]); return; }
    return n.oir<Record<string, string>>(`misEventos/${uid}`, async (m) => {
      const ids = Object.entries(m ?? {}).filter(([, p]) => p === 'seguidor').map(([k]) => k);
      const f = await Promise.all(ids.map(async (id) => { try { const [nombre, ciclista, fecha] = await Promise.all(['nombre', 'ciclista', 'fecha'].map((k) => n.leer<string>(`eventos/${id}/${k}`))); return nombre ? { id, nombre, ciclista: ciclista!, fecha: fecha! } : null; } catch { return null; } }));
      setV(f.filter((x): x is Fila => !!x).sort((a, b) => b.fecha.localeCompare(a.fecha)));
    }, () => {});
  }, [n, uid]);
  return v.length ? <section className="seguidos"><h2>{t.directo.seguidos}</h2>{v.map((e) => <Link key={e.id} to={`/directo/${e.id}`}><span><b>{e.ciclista}</b><small>{e.nombre}</small></span><small>{fechaCorta(e.fecha)}</small></Link>)}</section> : null;
}
