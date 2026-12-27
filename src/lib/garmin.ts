import { desempaquetar, ErrorSalida, leerSalida } from '@tudons/core';
import type { Nube } from './nube';
import { omitidasEnviadas, porOmitir } from './omitidas';
import { anadir, huella, leerSalidas, marcarGarmin } from './salidas';

export interface EstadoGarmin { ultima: number; error?: 'clave' | 'limite' | 'garmin' | 'otro'; completo?: boolean }
export type FichaGarmin = { nombre: string; inicio?: number; fit: boolean };
/** No todas las actividades son una salida válida: se recuerda para no volver a bajarlas. */
const MALAS = 'tudons-garmin-malas';
const malas = (): string[] => { try { return JSON.parse(localStorage.getItem(MALAS) ?? '[]'); } catch { return []; } };

/** Carga en el dispositivo las salidas que faltan entre dos momentos, de la más nueva a la más antigua. */
export async function cargarGarmin(n: Nube, uid: string, fichas: Record<string, FichaGarmin>, desde: number, hasta: number, avance: (hechas: number, total: number) => void, sigue: () => boolean) {
  const mias = porOmitir(); if (mias.length) { await n.poner(Object.fromEntries(mias.map((id) => [`garminOmitidas/${uid}/${id}`, true]))); omitidasEnviadas(mias); }
  const fuera = new Set([...Object.keys((await n.leer<Record<string, true>>(`garminOmitidas/${uid}`)) ?? {}), ...malas(), ...(await leerSalidas()).flatMap((s) => s.garmin ?? [])]);
  const l = Object.entries(fichas).filter(([id, f]) => f.fit && !fuera.has(id) && (f.inicio ?? Date.now()) >= desde && (f.inicio ?? Date.now()) < hasta).sort((a, b) => (b[1].inicio ?? 0) - (a[1].inicio ?? 0));
  for (let i = 0; i < l.length && sigue(); i++) {
    avance(i, l.length); const id = l[i][0], x = await n.leer<string>(`garminFit/${uid}/${id}`); if (!x) continue;
    try { for (const a of desempaquetar(`${id}.fit`, Uint8Array.from(atob(x), (c) => c.charCodeAt(0)))) { const { s } = await anadir(leerSalida(a), await huella(a.bytes), a.bytes, undefined, id); await marcarGarmin(s, id); } }
    catch (e) { if (!(e instanceof ErrorSalida)) throw e; try { localStorage.setItem(MALAS, JSON.stringify([...malas(), id])); } catch { /* sin espacio */ } }
  }
  return l.length;
}
