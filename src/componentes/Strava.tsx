import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorSalida } from '@tudons/core';
import { t } from '../i18n/es';
import { useSesion } from '../lib/sesion';
import { importarStrava, type Cuenta } from '../lib/strava';
import { Conector } from './Conector';
const T = t.strava, PIDE = 'https://www.strava.com/athlete/download_my_account';
/** Trae el historial con el archivo que Strava entrega. */
export function ConectorStrava() {
  const { plan } = useSesion(), [c, setC] = useState<Cuenta | null>(null), [lee, setLee] = useState(false), [mal, setMal] = useState(''), sigue = useRef(true);
  useEffect(() => { sigue.current = true; return () => { sigue.current = false; }; }, []);
  useEffect(() => { if (!lee) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f); }, [lee]);
  const elegir = async (f?: File) => { if (!f || lee) return; sigue.current = true; setLee(true); setMal(''); setC(null); try { await importarStrava(f, setC, () => sigue.current); } catch (e) { setMal(e instanceof ErrorSalida ? T.noVale : T.sitio); } setLee(false); };
  return <Conector id="strava" nombre="Strava" txt={T.txt}>
    {!plan.puede ? <Link className="b" to={plan.tipo === 'sinCuenta' ? '/entrar' : '/perfil'}>{t.suscripcion.importar[plan.tipo === 'sinCuenta' ? 'entrar' : 'plan']}</Link> : <div className="strava">
      <ol><li><a href={PIDE} target="_blank" rel="noreferrer">{T.pide}</a>{T.pide2}</li><li>{T.baja}</li><li>{T.elige}</li></ol>
      {c && <div role="status"><p className="c-bien">{lee ? T.va(c.hechas, c.total) : c.hechas < c.total ? T.parada(c.hechas, c.total) : T.fin}</p>{lee && <progress value={c.hechas} max={c.total || 1} aria-label={T.barra} />}<p>{T.cuenta(c)}</p>{lee && <p>{T.noCierres}</p>}</div>}
      {mal && <p className="error" role="alert">{mal}</p>}
      <div className="acciones izq">{lee ? <button className="b sec" onClick={() => { sigue.current = false; }}>{T.para}</button> : <label className="b">{T.boton}<input type="file" accept=".zip,application/zip" className="oculto" onChange={(e) => { elegir(e.target.files?.[0]); e.target.value = ''; }} /></label>}{c && !lee && <Link className="b sec" to="/salidas">{t.conectores.verSalidas}</Link>}</div></div>}
  </Conector>;
}
