import { ajustes, planComida, type Plan } from './comida';
import { leerEventos } from './eventos';
import { leerCiclista } from './salidas';
interface Visto { temp?: number; kg?: number }
const K = 'tudons-ruta-', lee = (id: string): Visto => { try { return (JSON.parse(localStorage.getItem(K + id) ?? '{}') ?? {}) as Visto; } catch { return {}; } };
/** El calor previsto y el peso con los que se vio el plan del evento: en ruta puede no haber cobertura para volver a pedirlos. */
export const guardaVisto = (id: string, temp: number | null, kg: number | null) => { try { localStorage.setItem(K + id, JSON.stringify({ ...lee(id), ...(temp === null ? {} : { temp }), ...(kg === null ? {} : { kg }) })); } catch { /* sin almacén */ } };
/** El mismo plan de comer y beber que enseña el evento, para avisar en ruta. Solo existe en el aparato del ciclista. */
export async function planDeRuta(nube: string): Promise<Plan | null> {
  const ev = (await leerEventos()).find((x) => x.nube === nube); if (!ev) return null; const yo = await leerCiclista(), v = lee(ev.id); return planComida(ev, yo?.peso ?? v.kg ?? null, v.temp ?? 20, ajustes(yo));
}
