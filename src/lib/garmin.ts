import { desempaquetar, ErrorSalida, leerSalida } from '@tudons/core';
import type { Nube } from './nube';
import { omitidasEnviadas, porOmitir } from './omitidas';
import { anadir, huella, leerSalidas, marcarGarmin } from './salidas';

export interface EstadoGarmin { ultima: number; error?: 'clave' | 'limite' | 'garmin' | 'tope' | 'otro'; completo?: boolean; total?: number }
export type FichaGarmin = { nombre: string; inicio?: number; fit: boolean };
/** No todas las actividades son una salida válida: se recuerda para no volver a bajarlas. */
const MALAS = 'tudons-garmin-malas';
/** Actividad → motivo. La versión anterior guardaba solo una lista sin motivos: se descarta y se vuelven a mirar. */
const malas = (): Record<string, string> => { try { const x = JSON.parse(localStorage.getItem(MALAS) ?? '{}'); return Array.isArray(x) ? {} : x; } catch { return {}; } };

export const reintentarMalas = () => { try { localStorage.removeItem(MALAS); } catch { /* sin almacén */ } };
/** Qué ha pasado con cada actividad que ha llegado de Garmin. */
export async function recuento(n: Nube, uid: string, fichas: Record<string, FichaGarmin>) {
  const aqui = new Set((await leerSalidas()).flatMap((s) => s.garmin ?? [])), om = new Set(Object.keys((await n.leer<Record<string, true>>(`garminOmitidas/${uid}`)) ?? {})), mal = malas(), r = { aqui: 0, borradas: 0, faltan: 0, fuera: [] as { id: string; inicio?: number; motivo: string }[] };
  for (const [id, f] of Object.entries(fichas)) if (aqui.has(id)) r.aqui++; else if (om.has(id)) r.borradas++; else if (!f.fit || mal[id]) r.fuera.push({ id, inicio: f.inicio, motivo: f.fit ? mal[id] : 'sin-archivo' }); else r.faltan++;
  r.fuera.sort((a, b) => (b.inicio ?? 0) - (a.inicio ?? 0));
  return r;
}
/** Carga en el dispositivo las salidas que faltan entre dos momentos, de la más nueva a la más antigua. */
export async function cargarGarmin(n: Nube, uid: string, fichas: Record<string, FichaGarmin>, desde: number, hasta: number, avance: (hechas: number, total: number) => void, sigue: () => boolean) {
  const mias = porOmitir(); if (mias.length) { await n.poner(Object.fromEntries(mias.map((id) => [`garminOmitidas/${uid}/${id}`, true]))); omitidasEnviadas(mias); }
  const fuera = new Set([...Object.keys((await n.leer<Record<string, true>>(`garminOmitidas/${uid}`)) ?? {}), ...Object.keys(malas()), ...(await leerSalidas()).flatMap((s) => s.garmin ?? [])]);
  const l = Object.entries(fichas).filter(([id, f]) => f.fit && !fuera.has(id) && (f.inicio ?? Date.now()) >= desde && (f.inicio ?? Date.now()) < hasta).sort((a, b) => (b[1].inicio ?? 0) - (a[1].inicio ?? 0));
  for (let i = 0; i < l.length && sigue(); i++) {
    avance(i, l.length); const id = l[i][0], x = await n.leer<string>(`garminFit/${uid}/${id}`); if (!x) continue;
    try { for (const a of desempaquetar(`${id}.fit`, Uint8Array.from(atob(x), (c) => c.charCodeAt(0)))) { const { s } = await anadir(leerSalida(a), await huella(a.bytes), a.bytes, undefined, id); await marcarGarmin(s, id); } }
    catch (e) { if (!(e instanceof ErrorSalida)) throw e; try { localStorage.setItem(MALAS, JSON.stringify({ ...malas(), [id]: e.codigo })); } catch { /* sin espacio */ } }
  }
  return l.length;
}
