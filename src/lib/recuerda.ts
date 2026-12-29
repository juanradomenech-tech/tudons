import type { Plan, Que } from './comida';
/** Lo que toca ahora. `bebe`: ml del trago. */
export interface Toca { bebe: number | null; come: Que | null; rellena: string | null }
/** En una bajada fuerte no se suelta el manillar: se espera, pero no más de esto. */
const BAJA = -4, ESPERA = 240, JUNTA = 120, ANTES = 0.4;
/**
 * Avisa de beber y comer por el tiempo que se lleva, y de rellenar, 400 m antes del sitio.
 * Lo que cae casi a la vez va en un solo aviso, y lo atrasado (sin GPS, por ejemplo) no se repite.
 */
export function crearRecuerdos(p: Pick<Plan, 'sorbos' | 'tomas' | 'rellenos'>, desde = { seg: 0, km: 0 }) {
  let l: { seg: number; ml?: number; que?: Que }[] = [...p.sorbos.map((x) => ({ seg: x.seg, ml: x.ml })), ...p.tomas.map((x) => ({ seg: x.seg, que: x.que }))].filter((x) => x.seg > desde.seg).sort((a, b) => a.seg - b.seg), r = p.rellenos.filter((x) => x.km > desde.km);
  return { lee(seg: number, km: number, pendiente: number): Toca | null {
    const sitio = r.find((x) => km >= x.km - ANTES); if (sitio) r = r.filter((x) => x.km > sitio.km); const rellena = sitio && km < sitio.km + 1 ? sitio.nombre : null;
    const primero = l[0]; let ya: typeof l = []; if (primero && seg >= primero.seg && !(pendiente < BAJA && seg - primero.seg < ESPERA)) { ya = l.filter((x) => x.seg <= seg + JUNTA); l = l.filter((x) => x.seg > seg + JUNTA); }
    if (!ya.length && !rellena) return null; return { bebe: [...ya].reverse().find((x) => x.ml)?.ml ?? null, come: [...ya].reverse().find((x) => x.que)?.que ?? null, rellena };
  } };
}
