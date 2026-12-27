import { gzipSync } from 'fflate';
/** Los archivos viajan como texto. Se comprimen antes; al leerlos, `desempaquetar` reconoce GZ y ZIP. */
export const enBase64 = (b: Uint8Array) => { const z = gzipSync(b); let s = ''; for (let i = 0; i < z.length; i += 0x8000) s += String.fromCharCode(...z.subarray(i, i + 0x8000)); return btoa(s); };
export const desdeBase64 = (x: string) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0));
