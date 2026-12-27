/**
 * Lector propio de archivos FIT: solo lo que Tudons necesita.
 * No se usa la librería oficial de Garmin porque su licencia no permite distribuirla en una web pública.
 */
export interface MensajeFit { tipo: number; c: Record<number, number | string | undefined> }
interface Campo { n: number; tam: number; base: number }
interface Def { tipo: number; le: boolean; campos: Campo[]; extra: number }

/** Lee un valor. Devuelve undefined si es el valor «sin dato» de su tipo. */
function valor(v: DataView, p: number, { tam, base }: Campo, le: boolean): number | string | undefined {
  const b = base & 0x1f;
  if (b === 7) { let s = ''; const bytes = new Uint8Array(v.buffer, v.byteOffset + p, tam); const fin = bytes.indexOf(0); s = new TextDecoder().decode(fin < 0 ? bytes : bytes.subarray(0, fin)); return s || undefined; }
  const ancho = [1, 1, 1, 2, 2, 4, 4, 0, 4, 8, 1, 2, 4, 1, 8, 8, 8][b];
  if (!ancho || tam < ancho) return undefined;
  switch (b) {
    case 0: case 2: case 13: { const x = v.getUint8(p); return x === 0xff ? undefined : x; }
    case 10: { const x = v.getUint8(p); return x === 0 ? undefined : x; }
    case 1: { const x = v.getInt8(p); return x === 0x7f ? undefined : x; }
    case 3: { const x = v.getInt16(p, le); return x === 0x7fff ? undefined : x; }
    case 4: { const x = v.getUint16(p, le); return x === 0xffff ? undefined : x; }
    case 11: { const x = v.getUint16(p, le); return x === 0 ? undefined : x; }
    case 5: { const x = v.getInt32(p, le); return x === 0x7fffffff ? undefined : x; }
    case 6: { const x = v.getUint32(p, le); return x === 0xffffffff ? undefined : x; }
    case 12: { const x = v.getUint32(p, le); return x === 0 ? undefined : x; }
    case 8: { const x = v.getFloat32(p, le); return Number.isFinite(x) ? x : undefined; }
    case 9: { const x = v.getFloat64(p, le); return Number.isFinite(x) ? x : undefined; }
    default: return undefined;
  }
}

/** Devuelve los mensajes 0 (archivo), 3 (usuario), 7 (zonas), 18 (sesión), 20 (registro), 21 (sucesos) y 104 (batería). Si el archivo está cortado, conserva lo leído. */
export function decodificarFit(bytes: Uint8Array): MensajeFit[] {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), res: MensajeFit[] = [];
  let p = 0;
  // Un archivo puede llevar varios FIT seguidos.
  while (p + 12 <= bytes.length) {
    const cab = v.getUint8(p);
    if (cab < 12 || String.fromCharCode(...bytes.subarray(p + 8, p + 12)) !== '.FIT') break;
    const fin = Math.min(bytes.length, p + cab + v.getUint32(p + 4, true)), defs = new Map<number, Def>();
    let q = p + cab, hora = 0;
    try {
      while (q < fin) {
        const h = v.getUint8(q++), comprimida = (h & 0x80) !== 0, local = comprimida ? (h >> 5) & 3 : h & 15;
        if (!comprimida && h & 0x40) {
          const le = v.getUint8(q + 1) === 0, tipo = v.getUint16(q + 2, le), n = v.getUint8(q + 4), campos: Campo[] = [];
          q += 5;
          for (let i = 0; i < n; i++, q += 3) campos.push({ n: v.getUint8(q), tam: v.getUint8(q + 1), base: v.getUint8(q + 2) });
          let extra = 0;
          if (h & 0x20) { const nd = v.getUint8(q++); for (let i = 0; i < nd; i++, q += 3) extra += v.getUint8(q + 1); }
          defs.set(local, { tipo, le, campos, extra });
          continue;
        }
        const d = defs.get(local);
        if (!d) throw new Error('sin-definicion');
        const quiero = d.tipo === 0 || d.tipo === 3 || d.tipo === 7 || d.tipo === 18 || d.tipo === 20 || d.tipo === 21 || d.tipo === 104, c: MensajeFit['c'] = {};
        if (q + d.campos.reduce((a, x) => a + x.tam, 0) + d.extra > fin) break;
        for (const f of d.campos) { if (quiero || f.n === 253) c[f.n] = valor(v, q, f, d.le); q += f.tam; }
        q += d.extra;
        if (typeof c[253] === 'number') hora = c[253];
        else if (comprimida) { const seg = h & 31; hora += (seg - (hora & 31) + 32) & 31; c[253] = hora; }
        if (quiero) res.push({ tipo: d.tipo, c });
      }
    } catch { break; }
    p = p + cab + v.getUint32(p + 4, true) + 2;
  }
  return res;
}
