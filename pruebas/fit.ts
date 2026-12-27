import { en } from './generar';
export interface OpcFit { seg?: number; w?: (s: number) => number | undefined; fc?: (s: number) => number | undefined; pausa?: [number, number]; sinGps?: [number, number]; alt?: (m: number) => number; vel?: number; inicio?: number; marca?: number; gps?: boolean; bigEndian?: boolean; comprimido?: boolean; extra?: boolean; pierde?: number; ftp?: number; marchas?: [t: number, plato: number, pinon: number][] }
type C = [n: number, tam: 1 | 2 | 4, base: number];
/** Escribe un FIT inventado, un registro por segundo. Solo para pruebas. */
export function crearFit(o: OpcFit = {}): Uint8Array {
  const { seg = 3600, vel = 8, inicio = Date.UTC(2027, 0, 10, 8, 0, 0), marca = 1, gps = true, bigEndian = false } = o, b: number[] = [];
  const pon = (x: number, tam: number) => { const y = Math.round(x) >>> 0; for (let i = 0; i < tam; i++) b.push((y >>> (8 * (bigEndian ? tam - 1 - i : i))) & 255); };
  const def = (local: number, tipo: number, campos: C[], dev = false) => { b.push(0x40 | (dev ? 0x20 : 0) | local, 0, bigEndian ? 1 : 0); pon(tipo, 2); b.push(campos.length); campos.forEach((c) => b.push(...c)); if (dev) b.push(1, 0, 2, 0); };
  const f0 = inicio / 1000 - 631065600, SEMI = 2 ** 31 / 180;
  def(0, 0, [[0, 1, 0], [1, 2, 0x84], [2, 2, 0x84], [4, 4, 0x86]]); b.push(0, 4); pon(marca, 2); pon(4062, 2); pon(f0, 4);
  const campos: C[] = [[0, 4, 0x85], [1, 4, 0x85], [5, 4, 0x86], [73, 4, 0x86], [78, 4, 0x86], [7, 2, 0x84], [29, 4, 0x86], [3, 1, 2], [4, 1, 2], [13, 1, 1]];
  def(1, 20, [[253, 4, 0x86], ...campos], o.extra); def(2, 20, campos, o.extra);
  if (o.ftp) { def(4, 7, [[3, 2, 0x84]]); b.push(4); pon(o.ftp, 2); }
  let m = 0, primero = true, ac = 0, antes = 0;
  for (let s = 0; s <= seg; s++) {
    if (o.pausa && s > o.pausa[0] && s < o.pausa[1]) continue;
    const p = en(m, 0), hueco = !gps || (o.sinGps && s >= o.sinGps[0] && s < o.sinGps[1]), comp = o.comprimido && !primero && s % 20 !== 0;
    if (comp) b.push(0x80 | (2 << 5) | ((f0 + s) & 31)); else { b.push(1); pon(f0 + s, 4); }
    primero = false;
    pon(hueco ? 0x7fffffff : p.lat * SEMI, 4); pon(hueco ? 0x7fffffff : p.lon * SEMI, 4); pon(m * 100, 4); pon(vel * 1000, 4); pon(((o.alt ? o.alt(m) : 100) + 500) * 5, 4);
    // `pierde`: cada tantos segundos el valor instantáneo no llega y se repite el anterior; la energía sí se suma.
    const w = o.w?.(s); if (w !== undefined) { ac += w; if (!(o.pierde && s % o.pierde === 0)) antes = w; }
    pon(w === undefined ? 0xffff : antes, 2); pon(w === undefined ? 0xffffffff : ac, 4); b.push(o.fc?.(s) ?? 0xff, 85, 15); if (o.extra) b.push(7, 7);
    m += vel;
  }
  if (o.marchas) { def(5, 21, [[253, 4, 0x86], [0, 1, 0], [3, 4, 0x86]]); for (const [t, pl, pi] of o.marchas) { b.push(5); pon(f0 + t, 4); b.push(43); pon(pl * 2 ** 24 + 2 ** 16 + pi * 256 + 4, 4); } def(6, 104, [[253, 4, 0x86], [2, 1, 2]]); for (const v of [73, 55]) { b.push(6); pon(f0, 4); b.push(v); } }
  def(3, 18, [[253, 4, 0x86], [5, 1, 0], [9, 4, 0x86], [22, 2, 0x84]]); b.push(3); pon(f0 + seg, 4); b.push(2); pon((m - vel) * 100, 4); pon(o.alt ? 321 : 0, 2);
  const cab = [14, 0x20, 0, 0, b.length & 255, (b.length >> 8) & 255, (b.length >> 16) & 255, (b.length >>> 24) & 255, 0x2e, 0x46, 0x49, 0x54, 0, 0];
  return Uint8Array.from([...cab, ...b, 0, 0]);
}
