import { useEffect, useState } from 'react';
import { t } from '../i18n/es';
import { refrescar } from '../lib/cambios';
import { ES_APP } from '../lib/nativo';
import { Marca } from './Iconos';
/** Cuánto hay que bajar el dedo, en píxeles, para que se actualice al soltar. */
const TOPE = 90;
/** Estirar la pantalla hacia abajo para actualizar. Solo en la app: Safari ya trae el suyo. Solo la bola, en el hueco entre la cabecera y el título, para no tapar nada; el texto queda para VoiceOver. */
export function Estirar() {
  const [y, setY] = useState(0), [va, setVa] = useState(false);
  useEffect(() => {
    if (!ES_APP && import.meta.env.VITE_NUBE !== 'local') return;
    let x0 = 0, y0: number | null = null, d = 0, ocupa = false;
    // Dentro de un mapa, un gráfico que se arrastra, el chat o un diálogo, el dedo es para otra cosa.
    const baja = (e: TouchEvent) => { d = 0; y0 = null; if (ocupa || e.touches.length > 1 || scrollY > 0 || (e.target as Element).closest?.('dialog, [role=dialog], .maplibregl-map, .chat, input, textarea, select')) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; };
    const mueve = (e: TouchEvent) => { if (y0 === null) return; const dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0); if (e.touches.length > 1 || scrollY > 0 || (d === 0 && dx > dy)) { y0 = null; d = 0; setY(0); return; } d = Math.max(0, dy); setY(d); };
    const suelta = async () => { if (y0 === null) return; y0 = null; if (d < TOPE) { d = 0; setY(0); return; } d = 0; ocupa = true; setVa(true); await refrescar(); ocupa = false; setVa(false); setY(0); };
    const anula = () => { y0 = null; d = 0; if (!ocupa) setY(0); }, o = { passive: true };
    addEventListener('touchstart', baja, o); addEventListener('touchmove', mueve, o); addEventListener('touchend', suelta); addEventListener('touchcancel', anula);
    return () => { removeEventListener('touchstart', baja); removeEventListener('touchmove', mueve); removeEventListener('touchend', suelta); removeEventListener('touchcancel', anula); };
  }, []);
  if (!va && y < 12) return null;
  return <div className={`estirar${va ? ' va' : ''}`} role="status" style={va ? undefined : { opacity: Math.min(1, y / TOPE), scale: String(0.6 + 0.4 * Math.min(1, y / TOPE)) }}><span style={va ? undefined : { rotate: `${y * 3}deg` }}><Marca /></span><em className="oculto">{va ? t.estirar.va : y >= TOPE ? t.estirar.suelta : t.estirar.sigue}</em></div>;
}
