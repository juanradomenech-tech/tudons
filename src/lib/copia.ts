import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import type { Ciclista } from '@tudons/core';
import { guardarEvento, leerEventos, type Evento } from './eventos';
import { guardarCiclista, leerCiclista, leerOriginal, leerSalidas, restaurarSalida, type Salida } from './salidas';

interface Copia { app: 'tudons'; v: 1; eventos: Evento[]; salidas: Salida[]; perfil: Ciclista }
export interface Recuento { eventos: number; salidas: number }

/** Todo lo del dispositivo en un ZIP: eventos, salidas con sus archivos originales y perfil. Los ejemplos no van. */
export async function crearCopia(): Promise<{ archivo: File; n: Recuento }> {
  const eventos = (await leerEventos()).filter((e) => !e.ejemplo), salidas = (await leerSalidas()).filter((s) => !s.ejemplo), z: Record<string, Uint8Array> = {};
  for (const g of salidas.flatMap((s) => s.grabaciones)) { const o = await leerOriginal(g.id); if (!o) throw new Error('original'); z[`originales/${g.id}`] = o; }
  const c: Copia = { app: 'tudons', v: 1, eventos, salidas, perfil: await leerCiclista() };
  z['tudons.json'] = strToU8(JSON.stringify(c));
  const d = new Date(), dia = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { archivo: new File([zipSync(z) as BlobPart], `tudons-copia-${dia}.zip`, { type: 'application/zip' }), n: { eventos: eventos.length, salidas: salidas.length } };
}
/** Añade lo que falte. No cambia ni borra lo que ya hay en el dispositivo. */
export async function recuperarCopia(f: File): Promise<Recuento> {
  const z = unzipSync(new Uint8Array(await f.arrayBuffer())), c = JSON.parse(strFromU8(z['tudons.json'])) as Copia;
  if (c.app !== 'tudons' || c.v !== 1) throw new Error('copia');
  const n: Recuento = { eventos: 0, salidas: 0 }, hay = new Set((await leerEventos()).map((e) => e.id));
  for (const e of c.eventos) if (!hay.has(e.id)) { await guardarEvento(e); n.eventos++; }
  for (const s of c.salidas) if (await restaurarSalida(s, (id) => z[`originales/${id}`])) n.salidas++;
  const yo = await leerCiclista(); await guardarCiclista({ peso: yo.peso ?? c.perfil.peso, fcMax: yo.fcMax ?? c.perfil.fcMax, ftp: yo.ftp ?? c.perfil.ftp, ...((yo.pico ?? c.perfil.pico) ? { pico: yo.pico ?? c.perfil.pico } : {}), ...((yo.tests ?? c.perfil.tests) ? { tests: yo.tests ?? c.perfil.tests } : {}), ...((yo.come ?? c.perfil.come) ? { come: yo.come ?? c.perfil.come } : {}), ...((yo.tension ?? c.perfil.tension) ? { tension: yo.tension ?? c.perfil.tension } : {}) });
  return n;
}
