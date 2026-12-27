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
/** Lo borrado aquí se recuerda hasta que la cuenta lo sepa, para que no vuelva. */
export const borrados = (): Borrado[] => { try { return JSON.parse(localStorage.getItem(BORR) ?? '[]'); } catch { return []; } };
const pon = (l: Borrado[]) => { try { localStorage.setItem(BORR, JSON.stringify(l)); } catch { /* sin espacio */ } };
export const apuntarBorrado = (tipo: TipoDato, id: string) => { pon([...borrados().filter((b) => b.id !== id), { tipo, id, t: Date.now() }]); haCambiado(); };
export const olvidarBorrados = (ids?: string[]) => pon(ids ? borrados().filter((b) => !ids.includes(b.id)) : []);
