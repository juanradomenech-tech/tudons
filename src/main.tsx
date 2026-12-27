import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Link, Route, Routes } from 'react-router-dom';
import '@fontsource/barlow-condensed/300.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/700.css';
import './estilos.css';
import { Marca } from './componentes/Iconos';
import { Inicio } from './pantallas/Inicio';
import { Formulario } from './pantallas/Formulario';
import { Detalle } from './pantallas/Detalle';

createRoot(document.getElementById('root')!).render(<StrictMode><HashRouter>
  <nav className="barra"><Link to="/"><Marca /><span>Tudons</span></Link></nav>
  <Routes><Route path="/" element={<Inicio />} /><Route path="/nuevo" element={<Formulario key="nuevo" />} /><Route path="/evento/:id" element={<Detalle />} /><Route path="/evento/:id/editar" element={<Formulario />} /><Route path="*" element={<Inicio />} /></Routes>
</HashRouter></StrictMode>);
