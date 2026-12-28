import { desempaquetar, ErrorSalida, leerSalida } from '@tudons/core';
import { inflateSync } from 'fflate';
import { anadir, huella } from './salidas';
/**
 * Historial de Strava a partir del archivo que Strava entrega a cada persona. No se usa su API: sus normas (5.4, 5.5 y 6.2, de junio de 2026)
 * solo dejan guardar los datos 7 días y no permiten juntarlos con otros. El archivo trae los originales y es de quien lo pide.
 */
export interface EntradaZip { nombre: string; metodo: number; comp: number; pos: number }
const u8 = async (f: Blob, a: number, b: number) => new Uint8Array(await f.slice(a, b).arrayBuffer()), v = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
/** Lee solo el índice del ZIP. El de Strava lleva también fotos y puede pesar gigas: nunca se carga entero. */
export async function indiceZip(f: Blob): Promise<EntradaZip[]> {
  const a = Math.max(0, f.size - 65_557), cola = await u8(f, a, f.size), d = v(cola); let i = cola.length - 22; while (i >= 0 && d.getUint32(i, true) !== 0x06054b50) i--; if (i < 0) throw new ErrorSalida('formato');
  let n = d.getUint16(i + 10, true), tam = d.getUint32(i + 12, true), ini = d.getUint32(i + 16, true);
  if (n === 0xffff || tam === 0xffffffff || ini === 0xffffffff) { // más de 4 GB o de 65.535 archivos
    if (i < 20 || d.getUint32(i - 20, true) !== 0x07064b50) throw new ErrorSalida('dañado'); const p = Number(d.getBigUint64(i - 12, true)), z = v(await u8(f, p, p + 56)); if (z.byteLength < 56 || z.getUint32(0, true) !== 0x06064b50) throw new ErrorSalida('dañado');
    n = Number(z.getBigUint64(32, true)); tam = Number(z.getBigUint64(40, true)); ini = Number(z.getBigUint64(48, true));
  }
  const c = await u8(f, ini, ini + tam), q = v(c), l: EntradaZip[] = []; let p = 0;
  for (let k = 0; k < n; k++) {
    if (p + 46 > c.length || q.getUint32(p, true) !== 0x02014b50) throw new ErrorSalida('dañado');
    let comp = q.getUint32(p + 20, true), pos = q.getUint32(p + 42, true); const orig = q.getUint32(p + 24, true), ln = q.getUint16(p + 28, true), le = q.getUint16(p + 30, true), lc = q.getUint16(p + 32, true);
    if (comp === 0xffffffff || pos === 0xffffffff) for (let e = p + 46 + ln; e + 4 <= p + 46 + ln + le; e += 4 + q.getUint16(e + 2, true)) if (q.getUint16(e, true) === 1) { let x = e + 4; if (orig === 0xffffffff) x += 8; if (comp === 0xffffffff) { comp = Number(q.getBigUint64(x, true)); x += 8; } if (pos === 0xffffffff) pos = Number(q.getBigUint64(x, true)); }
    l.push({ nombre: new TextDecoder().decode(c.subarray(p + 46, p + 46 + ln)), metodo: q.getUint16(p + 10, true), comp, pos }); p += 46 + ln + le + lc;
  }
  return l;
}
export async function sacar(f: Blob, e: EntradaZip): Promise<Uint8Array> {
  const h = v(await u8(f, e.pos, e.pos + 30)); if (h.byteLength < 30 || h.getUint32(0, true) !== 0x04034b50) throw new ErrorSalida('dañado');
  const a = e.pos + 30 + h.getUint16(26, true) + h.getUint16(28, true), b = await u8(f, a, a + e.comp); if (e.metodo === 0) return b; if (e.metodo === 8) try { return inflateSync(b); } catch { /* cortado */ } throw new ErrorSalida('dañado');
}
/** CSV con comillas y saltos de línea dentro de los campos. */
export function leerCsv(t: string): string[][] {
  const r: string[][] = []; let f: string[] = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += x; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === ',') { f.push(c); c = ''; } else if (x === '\n') { f.push(c); r.push(f); f = []; c = ''; } else if (x !== '\r') c += x; }
  if (c || f.length) { f.push(c); r.push(f); } return r;
}
/** Se descarta lo que seguro que no es bici. Lo dudoso se intenta leer, para no perder salidas por un nombre traducido. */
const BICI = /ride|bici|cicl|velo|bike|cycl/i, OTRO = /run|carrera|correr|walk|camina|paseo|hik|sender|swim|nata|row|remo|kayak|canoe|paddle|surf|ski|esqu|snow|raqueta|skat|patin|yoga|pilates|weight|pesas|fuerza|workout|entrenamiento|training|crossfit|elliptical|el[ií]ptica|stair|climb|escalad|golf|soccer|f[uú]tbol|tennis|tenis|p[aá]del|pickle|squash|badminton|sail|vela|wheelchair/i;
/** Archivos de las salidas en bici, según la lista de Strava. El nombre de las columnas cambia con el idioma; su contenido, no. null si no se reconoce ninguna. */
export function enBici(csv: string): Set<string> | null { const s = new Set<string>(); for (const f of leerCsv(csv)) { const a = f.find((x) => /^activities\/\S+$/.test(x)); if (a && (BICI.test(f[3] ?? '') || !OTRO.test(f[3] ?? ''))) s.add(a); } return s.size ? s : null; }

export interface Cuenta { total: number; hechas: number; nuevas: number; repetidas: number; unidas: number; otras: number; malas: number }
/** Importa una a una las salidas en bici. Se puede parar y repetir: lo que ya está no se duplica. */
export async function importarStrava(f: Blob, avisa: (c: Cuenta) => void, sigue: () => boolean): Promise<Cuenta> {
  const ix = await indiceZip(f), raiz = (n: string) => n.slice(Math.max(0, n.search(/(^|\/)activities(\/|\.csv$)/))).replace(/^\//, ''), csv = ix.find((e) => raiz(e.nombre) === 'activities.csv'); if (!csv) throw new ErrorSalida('formato');
  const bici = enBici(new TextDecoder().decode(await sacar(f, csv))), todos = ix.filter((e) => /^activities\/.+\.(fit|gpx|tcx)(\.gz)?$/i.test(raiz(e.nombre))), l = bici ? todos.filter((e) => bici.has(raiz(e.nombre))) : todos;
  const c: Cuenta = { total: l.length, hechas: 0, nuevas: 0, repetidas: 0, unidas: 0, otras: todos.length - l.length, malas: 0 }; avisa({ ...c });
  for (const e of l) {
    if (!sigue()) break;
    try { const x = desempaquetar(e.nombre.split('/').pop()!, await sacar(f, e))[0], { tipo } = await anadir(leerSalida(x), await huella(x.bytes), x.bytes); c[tipo === 'ok' ? 'nuevas' : tipo === 'unida' ? 'unidas' : 'repetidas']++; }
    catch (y) { if (y instanceof ErrorSalida) c[y.codigo === 'otro-deporte' ? 'otras' : 'malas']++; else throw y; } // sin espacio: no se sigue
    c.hechas++; avisa({ ...c }); await new Promise((r) => setTimeout(r, 0));
  }
  return c;
}
