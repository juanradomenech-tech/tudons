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
/** ¿Este móvil abre el menú de compartir con un archivo así? En el ordenador se descarga. */
export const comparteArchivo = (archivo: File) => ES_APP || (matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [archivo] }));
/** Menú de compartir en el móvil; descarga en el ordenador o si el menú no se abre. Hay que llamarla directamente desde el toque. */
export async function enviarArchivo(archivo: File) {
  if (ES_APP || !comparteArchivo(archivo)) return entregar(archivo);
  try { await navigator.share({ files: [archivo] }); } catch (e) { if ((e as Error)?.name !== 'AbortError') await entregar(archivo); }
}
/** false si no se puede compartir en este aparato. */
export async function compartir(text: string, url: string) {
  if (ES_APP) { const { Share } = await import('@capacitor/share'); try { await Share.share({ text, url }); } catch { /* canceló */ } return true; }
  if (!navigator.share) return false; try { await navigator.share({ text, url }); } catch { /* canceló */ } return true;
}
type ConAgenda = Navigator & { contacts?: { select(p: string[]): Promise<{ tel?: string[]; name?: string[] }[]> } };
/** Agenda: la del iPhone en la app; en la web, solo donde el navegador la ofrece (Android). */
export const HAY_AGENDA = ES_APP || !!(navigator as ConAgenda).contacts?.select;
export async function elegirContacto(): Promise<{ numero?: string; nombre?: string } | null> {
  if (ES_APP) return (await import('@tudons/gps')).Contacto.elegir();
  const [c] = await (navigator as ConAgenda).contacts!.select(['name', 'tel']); return c ? { numero: c.tel?.[0], nombre: c.name?.[0] } : null;
}
/** Pide permiso para avisar. En la web los avisos se ven en la propia pantalla. */
export async function pedirAvisos() { if (!ES_APP) return; try { const { LocalNotifications: L } = await import('@capacitor/local-notifications'); await L.requestPermissions(); } catch { /* sin avisos: queda el de la pantalla */ } }
let nAviso = Math.floor(Date.now() / 1000) % 1e8;
/** Suena también con la pantalla apagada y, con el iPhone bloqueado, pasa al Apple Watch. */
export async function avisar(title: string, body: string) {
  if (!ES_APP) { navigator.vibrate?.([200, 100, 200]); return; }
  try { const { LocalNotifications: L } = await import('@capacitor/local-notifications'); await L.schedule({ notifications: [{ id: ++nAviso, title, body, sound: 'default' }] }); } catch { /* queda el de la pantalla */ }
}
/** Abre una página externa sin salir de la app. */
export async function abrir(url: string) { if (!ES_APP) return location.assign(url); const { Browser } = await import('@capacitor/browser'); await Browser.open({ url }); }
/** Enlaces tudons:// que abren la app: la vuelta de WHOOP. */
export async function arrancarApp(alVolver: (q: URLSearchParams) => void) {
  if (!ES_APP) return; const [{ App }, { Browser }] = await Promise.all([import('@capacitor/app'), import('@capacitor/browser')]);
  await App.addListener('appUrlOpen', ({ url }) => { const ir = /^tudons:\/\/ir\/(salidas|cuerpo|perfil|entrar)$/.exec(url); if (ir) { location.hash = `#/${ir[1]}`; return; } if (!url.startsWith('tudons://whoop')) return; Browser.close().catch(() => {}); alVolver(new URL(url).searchParams); });
}
