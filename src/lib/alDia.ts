import { ES_APP } from './nativo';
/** El archivo principal que nombra una portada: cambia con cada publicación. */
export const versionDe = (html: string) => /assets\/index-[\w-]+\.js/.exec(html)?.[0] ?? null;
/** Pantallas donde recargar cortaría algo: un formulario, un mapa a medio dibujar o la posición en directo. */
const OCUPADA = /^#\/(nuevo|entrar|directo|seguir|evento\/[^/]+\/(directo|editar))/;
const HECHA = 'tudons-al-dia', CADA = 60_000;
/**
 * Una pestaña abierta se queda con la versión con la que se abrió. Al volver a ella (o al cambiar de pantalla) mira si hay otra publicada y se recarga sola,
 * salvo que se esté escribiendo, haya un diálogo abierto o la pantalla no lo permita. Nunca recarga dos veces por la misma versión.
 */
export function vigilarVersion() {
  const mia = versionDe([...document.scripts].map((s) => s.src).join(' ')); if (ES_APP || !mia) return;
  let ult = 0, nueva: string | null = null, tocada = false, mirando = false;
  const libre = () => !tocada && !OCUPADA.test(location.hash) && !document.querySelector('dialog[open], [role=dialog]') && !document.activeElement?.matches('input, textarea, select');
  const recarga = () => { if (!nueva || !libre()) return; try { if (sessionStorage.getItem(HECHA) === nueva) return; sessionStorage.setItem(HECHA, nueva); } catch { return; } location.reload(); };
  const mira = async () => {
    if (document.hidden || mirando) return; if (nueva) return recarga(); if (Date.now() - ult < CADA) return; mirando = true; ult = Date.now();
    try { const r = await fetch(`./?al-dia=${Date.now()}`, { cache: 'no-store' }), v = r.ok ? versionDe(await r.text()) : null; if (v && v !== mia) { nueva = v; recarga(); } } catch { /* sin conexión: otra vez será */ } finally { mirando = false; }
  };
  addEventListener('input', () => { tocada = true; }, true); addEventListener('hashchange', () => { tocada = false; mira(); });
  document.addEventListener('visibilitychange', mira); addEventListener('focus', mira); addEventListener('pageshow', mira); setInterval(mira, 10 * CADA);
}
