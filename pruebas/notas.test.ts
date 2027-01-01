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
test('lo contado en dos aparatos se suma, y lo quitado en uno no vuelve', async () => {
  const c = (t: number, b = false) => (b ? { t, x: '', b: true } : { t, x: `c${t}` }), con = (...l: unknown[]) => ({ ...ficha(false), nota: { e: 5, c: l } });
  nube = { s1: { t: 300, d: JSON.stringify(con(c(1), c(2, true))) } }; bd.set('tudons-salidas/salidas|s1', { ...con(c(2), c(3)), mod: 400, resumen: { marcha: 60, version: VERSION_CALCULO }, trazo: null }); await sincronizar(n, 'u');
  const q = [c(1), c(2, true), c(3)]; expect((await leerSalidas())[0].nota!.c).toEqual(q); expect(JSON.parse(nube.s1.d).nota.c).toEqual(q); const t = nube.s1.t; await sincronizar(n, 'u'); expect(nube.s1.t).toBe(t);
  // Si la de la cuenta es la más nueva, manda su nota pero no se pierden los comentarios de aquí.
  const { unirNota } = await import('../src/lib/salidas'); expect(unirNota({ e: 7, c: [c(1)] } as never, { e: 2, c: [c(3)] } as never)).toEqual({ e: 7, c: [c(1), c(3)] });
});
test('lo mismo con los eventos', async () => {
  const { guardarEvento, leerEventos } = await import('../src/lib/eventos'), { crearRecorrido, empaquetar } = await import('@tudons/core'), r = crearRecorrido(Array.from({ length: 30 }, (_, i) => ({ lat: 38 + i * 0.01, lon: -0.5, ele: 100 }))), e = (l: unknown[]) => ({ id: 'e1', nombre: 'Marcha', fecha: '2027-01-06', salida: '10:30', zona: 'Europe/Madrid', modalidad: 'marcha', objetivoMin: null, puntos: [], comentarios: l }), a = { t: 1, x: 'a' }, b = { t: 2, x: 'b' }; let re: Record<string, any>;
  const m = { leer: async (p: string) => (p === 'cuenta/u' ? structuredClone({ eventos: re }) : null), poner: async (c: Record<string, any>) => { for (const [k, v] of Object.entries(c)) re[k.split('/').pop()!] = v; } } as never, lee = () => JSON.parse(re.e1.d).comentarios;
  for (const [aqui, alli] of [[200, 300], [300, 200]]) { bd.clear(); re = { e1: { t: alli, d: JSON.stringify({ ...e([a]), recorrido: empaquetar(r) }) } }; await guardarEvento({ ...e([b]), recorrido: r } as never, aqui); await sincronizar(m, 'u'); expect((await leerEventos())[0].comentarios).toEqual([a, b]); expect(lee()).toEqual([a, b]); const t = re.e1.t; await sincronizar(m, 'u'); expect(re.e1.t).toBe(t); }
});
