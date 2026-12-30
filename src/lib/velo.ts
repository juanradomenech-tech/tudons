import { ES_APP } from './nativo';
/**
 * Difuminado detrás de la hora en Safari del iPhone. Safari recorta todo lo fijo o pegajoso a la altura de la cabecera, pero deja ver la página por encima:
 * el velo es una sola capa del documento que sigue al desplazamiento y hace también de vidrio de la cabecera. Comprobado en el simulador (rama `franja`).
 */
export function arrancarVelo() {
  if (ES_APP || !CSS.supports('-webkit-touch-callout', 'none')) return;
  const v = document.createElement('div'); v.id = 'velo'; v.setAttribute('aria-hidden', 'true'); document.body.append(v); document.documentElement.dataset.velo = '';
  const sigue = () => { v.style.transform = `translate3d(0, ${scrollY}px, 0)`; }; addEventListener('scroll', sigue, { passive: true }); addEventListener('resize', sigue); sigue();
}
