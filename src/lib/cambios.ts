/** Avisos entre el almacén del dispositivo, la cuenta y las pantallas. */
const CAMBIO = 'tudons-cambio', DATOS = 'tudons-datos', BORR = 'tudons-borrados';
export type TipoDato = 'eventos' | 'salidas';
export interface Borrado { tipo: TipoDato; id: string; t: number }
/** El usuario ha cambiado algo aquí: hay que guardarlo en la cuenta. */
export const haCambiado = () => window.dispatchEvent(new Event(CAMBIO));
export const alCambiar = (f: () => void) => { addEventListener(CAMBIO, f); return () => removeEventListener(CAMBIO, f); };
/** Han llegado datos de la cuenta: las pantallas deben releer. */
export const hanLlegado = () => window.dispatchEvent(new Event(DATOS));
export const alLlegar = (f: () => void) => { addEventListener(DATOS, f); return () => removeEventListener(DATOS, f); };
const REFRESCA = 'tudons-refresca';
/** Se ha estirado la pantalla: cada parte vuelve a pedir lo suyo y se espera a todas (como mucho, 15 s). */
export async function refrescar() { const l: Promise<unknown>[] = []; dispatchEvent(new CustomEvent(REFRESCA, { detail: l })); await Promise.race([Promise.allSettled(l), new Promise((r) => setTimeout(r, 15_000))]); }
export const alRefrescar = (f: () => Promise<unknown>) => { const g = (e: Event) => (e as CustomEvent<Promise<unknown>[]>).detail.push(f()); addEventListener(REFRESCA, g); return () => removeEventListener(REFRESCA, g); };
/** Lo borrado aquí se recuerda hasta que la cuenta lo sepa, para que no vuelva. */
export const borrados = (): Borrado[] => { try { return JSON.parse(localStorage.getItem(BORR) ?? '[]'); } catch { return []; } };
const pon = (l: Borrado[]) => { try { localStorage.setItem(BORR, JSON.stringify(l)); } catch { /* sin espacio */ } };
export const apuntarBorrado = (tipo: TipoDato, id: string) => { pon([...borrados().filter((b) => b.id !== id), { tipo, id, t: Date.now() }]); haCambiado(); };
export const olvidarBorrados = (ids?: string[]) => pon(ids ? borrados().filter((b) => !ids.includes(b.id)) : []);
