import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import '@fontsource/barlow-condensed/300.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/700.css';
import './estilos.css';
import { t } from './i18n/es';
import { arrancarTema } from './lib/tema';
import { arrancarApp } from './lib/nativo';
import { recogerVuelta, vueltaApp } from './lib/whoop';
import { vigilarVersion } from './lib/alDia';
import { arrancarVelo } from './lib/velo';
import { Arriba } from './componentes/Arriba';
import { Sincronia } from './componentes/Sincronia';
import { Estirar } from './componentes/Estirar';
import { ConSesion, useSesion } from './lib/sesion';
import { IconoMenu, Marca } from './componentes/Iconos';
import { Informe } from './pantallas/Informe';
import { Inicio } from './pantallas/Inicio';
import { Formulario } from './pantallas/Formulario';
import { Detalle } from './pantallas/Detalle';
import { Salidas } from './pantallas/Salidas';
import { Analisis } from './pantallas/Analisis';
import { Directo, Entrar, Publicar, Seguir } from './pantallas/Directo';
import { Legal } from './pantallas/Legal';
import { Cuerpo } from './pantallas/Cuerpo';
import { HAY_NUBE } from './lib/nube';
import { oirAviso } from './lib/avisoNoche';
import { Conectores } from './pantallas/Conectores';
import { Perfil } from './pantallas/Perfil';
import { ConPlan } from './componentes/Suscripcion';
import { Amigo, SincroAmigos } from './componentes/Amigos';

function Menu() {
  const { yo } = useSesion(), nom = yo?.nombre.trim().split(/\s+/)[0], { pathname: p } = useLocation(), a = p.startsWith('/salida') ? 'salidas' : p === '/perfil' ? 'perfil' : p === '/conectores' ? 'conectores' : HAY_NUBE && (p === '/' || p === '/legal' || p === '/entrar' || p.startsWith('/informe')) ? '' : 'eventos';
  return <>{([['eventos', '/eventos'], ['salidas', '/salidas'], ['conectores', '/conectores'], ['perfil', '/perfil']] as const).filter(([k]) => k !== 'conectores' || HAY_NUBE).map(([k, r]) => <Link key={k} to={r} className={a === k ? 'active' : ''} aria-current={a === k ? 'page' : undefined} aria-label={k === 'perfil' && nom ? t.menuPerfil(nom) : undefined}><IconoMenu k={k} /><span className="m-t">{(k === 'perfil' && nom) || t.menu[k]}</span></Link>)}</>;
}
arrancarTema(); recogerVuelta(); arrancarApp(vueltaApp); oirAviso();
arrancarVelo(); vigilarVersion();
createRoot(document.getElementById('root')!).render(<StrictMode><HashRouter><ConSesion><Arriba /><Sincronia /><SincroAmigos /><Estirar />
  <nav className="barra"><Link to="/" className="logo" aria-label={t.portada}><Marca /><span>Tudons</span></Link><span className="menu"><Menu /></span></nav>
  <Routes><Route path="/" element={HAY_NUBE ? <Cuerpo /> : <Inicio />} /><Route path="/eventos" element={<Inicio />} /><Route path="/nuevo" element={<ConPlan que="crear"><Formulario key="nuevo" /></ConPlan>} /><Route path="/evento/:id" element={<Detalle />} /><Route path="/evento/:id/editar" element={<Formulario />} />{HAY_NUBE && <Route path="/conectores" element={<Conectores />} />}<Route path="/salidas" element={<Salidas />} /><Route path="/salida/:id" element={<Analisis />} /><Route path="/evento/:id/directo" element={<Publicar />} /><Route path="/directo/:id" element={<Directo />} /><Route path="/seguir/:id/:codigo" element={<Seguir />} /><Route path="/entrar" element={<Entrar />} /><Route path="/amigo/:codigo" element={<Amigo />} /><Route path="/legal" element={<Legal />} /><Route path="/cuerpo" element={<Navigate to="/" replace />} /><Route path="/informe" element={<Informe />} /><Route path="/informe/:id" element={<Informe />} /><Route path="/perfil" element={<Perfil />} /><Route path="*" element={<Inicio />} /></Routes>
</ConSesion></HashRouter></StrictMode>);
