import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useGarmin } from '../componentes/Bienvenida';
import { Conector } from '../componentes/Conector';
import { ConectorStrava } from '../componentes/Strava';
import { ConexionWhoop } from '../componentes/Whoop';
import { t } from '../i18n/es';
import { horaLocal } from '../lib/formato';
import { HAY_SALUD, useNoches } from '../lib/salud';
import { useSesion } from '../lib/sesion';
const T = t.conectores;

/** Todo lo que se puede conectar, en un solo sitio. */
export function Conectores() {
  const { n, uid, cargando } = useSesion(), g = useGarmin(), s = useNoches();
  useEffect(() => { document.title = `${T.titulo} · ${t.app}`; }, []);
  return <main className="hoja estrecha"><h1>{T.titulo}</h1><p className="entradilla">{T.intro}</p>
    {!uid && !cargando && <div className="guardado"><div><p>{T.sinCuenta}</p></div><Link className="b" to="/entrar">{t.nube.registroB}</Link></div>}
    {n === null && !cargando && <p className="error">{t.nube.sinConexion}</p>}
    <ul className="conectores">
      {uid && g && <Conector nombre="Garmin" bien={!g.error} estado={g.error ? t.salidas.garmin.e[g.error] : T.alDia(horaLocal(g.ultima / 1000))} txt={T.garmin}><Link className="b sec" to="/salidas">{T.verSalidas}</Link></Conector>}
      <ConexionWhoop />
      <Conector id="apple" nombre="Apple Salud" bien={s.si} estado={s.si ? T.conectado : ''} txt={HAY_SALUD ? T.apple : T.appleWeb}>
        {HAY_SALUD && (s.si ? <><Link className="b sec" to="/">{T.verCuerpo}</Link><button className="b texto" onClick={s.quitar}>{t.whoop.desconectar}</button></> : <button className="b" onClick={s.conectar}>{T.conectarApple}</button>)}
        {s.mal && <p className="error" role="alert">{t.cuerpo.malS}</p>}</Conector>
      <ConectorStrava />
      <Conector id="archivos" nombre={T.archivos} txt={T.archivosTxt}><Link className="b sec" to="/salidas">{t.salidas.importar}</Link></Conector>
      <Conector nombre={T.sensores} txt={T.sensoresTxt} />
    </ul>
    {!(uid && g === undefined) && <p className="ayuda">{T.faltan(uid && g ? T.marcas : `Garmin, ${T.marcas}`)}</p>}
  </main>;
}
