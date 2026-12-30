import { VERSION_CALCULO } from '@tudons/core';
import { beforeEach, expect, test, vi } from 'vitest';
vi.stubGlobal('window', globalThis); vi.stubGlobal('dispatchEvent', () => true);
const bd = new Map<string, unknown>();
vi.mock('idb-keyval', () => ({ createStore: (a: string, b: string) => `${a}/${b}`, get: async (k: string, s: string) => structuredClone(bd.get(`${s}|${k}`)), set: async (k: string, v: unknown, s: string) => { bd.set(`${s}|${k}`, structuredClone(v)); }, del: async (k: string, s: string) => { bd.delete(`${s}|${k}`); }, values: async (s: string) => [...bd].filter(([k]) => k.startsWith(`${s}|`)).map(([, v]) => structuredClone(v)), keys: async (s: string) => [...bd.keys()].filter((k) => k.startsWith(`${s}|`)).map((k) => k.slice(s.length + 1)), clear: async () => { bd.clear(); }, setMany: async () => {}, delMany: async () => {}, getMany: async () => [], entries: async () => [] }));
const { sincronizar } = await import('../src/lib/cuenta'), { leerSalidas } = await import('../src/lib/salidas');
const nota = { e: 7, p: 'mal' } as never, g = { id: 'g1', archivo: 'a.fit', importado: 1, inicio: 1000, duracion: 60, garmin: '9' };
const ficha = (n: boolean) => ({ id: 's1', inicio: 1000, nombre: 'Salida', principal: 'g1', pulso: null, grabaciones: [g], ...(n ? { nota } : {}) });
let nube: Record<string, any>;
const n = { leer: async (p: string) => (p === 'cuenta/u' ? structuredClone({ salidas: nube }) : null), poner: async (c: Record<string, any>) => { for (const [k, v] of Object.entries(c)) nube[k.split('/').pop()!] = v; } } as never;
/** Lo que hay en el dispositivo, sin pasar por la importación. */
const pon = (mod: number, con: boolean) => bd.set('tudons-salidas/salidas|s1', { ...ficha(con), mod, resumen: { marcha: 60, version: VERSION_CALCULO }, trazo: null });
beforeEach(() => bd.clear());
test('la app importa la salida después de la nota: la recoge y no la borra de la cuenta', async () => {
  nube = { s1: { t: 100, d: JSON.stringify(ficha(true)) } }; pon(200, false); await sincronizar(n, 'u');
  expect((await leerSalidas())[0].nota).toEqual(nota); expect(JSON.parse(nube.s1.d).nota).toEqual(nota); expect(nube.s1.t).toBe(200);
});
test('si la cuenta ya se quedó sin nota, el dispositivo que la tiene la repone con una hora más nueva', async () => {
  nube = { s1: { t: 200, d: JSON.stringify(ficha(false)) } }; pon(200, true); await sincronizar(n, 'u');
  expect(JSON.parse(nube.s1.d).nota).toEqual(nota); expect(nube.s1.t).toBe(201); expect((await leerSalidas())[0].mod).toBe(201);
  const antes = JSON.stringify(nube); await sincronizar(n, 'u'); expect(JSON.stringify(nube)).toBe(antes);
});
