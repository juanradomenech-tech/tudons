import { Capacitor } from '@capacitor/core';
/** Lo que cambia dentro de la app de iPhone. En la web, nada de esto se descarga. */
export const ES_APP = Capacitor.isNativePlatform();
export const WEB = 'https://tudons.juanradomenech.com/';
/** Dirección pública de la web: los enlaces que se comparten desde la app tienen que abrirse en cualquier móvil. */
export const base = () => (ES_APP ? WEB : location.href.split('#')[0].split('?')[0]);
/** Entrega un archivo: hoja de compartir en la app; descarga en la web. */
export async function entregar(archivo: File) {
  if (ES_APP) {
    const [{ Filesystem, Directory }, { Share }, { enBase64 }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share'), import('./base64')]);
    const f = await Filesystem.writeFile({ path: archivo.name, data: enBase64(new Uint8Array(await archivo.arrayBuffer())), directory: Directory.Cache });
    try { await Share.share({ title: archivo.name, files: [f.uri] }); } catch (e) { if (!/cancel/i.test(String((e as Error)?.message))) throw e; } return;
  }
  const u = URL.createObjectURL(archivo), a = document.createElement('a'); a.href = u; a.download = archivo.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60_000);
}
/** false si no se puede compartir en este aparato. */
export async function compartir(text: string, url: string) {
  if (ES_APP) { const { Share } = await import('@capacitor/share'); try { await Share.share({ text, url }); } catch { /* canceló */ } return true; }
  if (!navigator.share) return false; try { await navigator.share({ text, url }); } catch { /* canceló */ } return true;
}
/** Abre una página externa sin salir de la app. */
export async function abrir(url: string) { if (!ES_APP) return location.assign(url); const { Browser } = await import('@capacitor/browser'); await Browser.open({ url }); }
/** Enlaces tudons:// que abren la app: la vuelta de WHOOP. */
export async function arrancarApp(alVolver: (q: URLSearchParams) => void) {
  if (!ES_APP) return; const [{ App }, { Browser }] = await Promise.all([import('@capacitor/app'), import('@capacitor/browser')]);
  await App.addListener('appUrlOpen', ({ url }) => { const ir = /^tudons:\/\/ir\/(salidas|cuerpo|perfil|entrar)$/.exec(url); if (ir) { location.hash = `#/${ir[1]}`; return; } if (!url.startsWith('tudons://whoop')) return; Browser.close().catch(() => {}); alVolver(new URL(url).searchParams); });
}
