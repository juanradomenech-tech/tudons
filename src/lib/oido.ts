import { ES_APP } from './nativo';
/** Dictar. En la app, dentro del iPhone; en la web, con el dictado del navegador, que puede mandar la voz a Apple o a Google: se avisa. */
interface Web { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onstart: (() => void) | null; onaudiostart: (() => void) | null; onspeechstart: (() => void) | null; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }
const Rec = () => { const v = window as unknown as { SpeechRecognition?: new () => Web; webkitSpeechRecognition?: new () => Web }; return v.SpeechRecognition ?? v.webkitSpeechRecognition; };
export const HAY_OIDO = ES_APP || (typeof window !== 'undefined' && !!Rec());
export type FalloOido = 'permiso' | 'nada' | 'no';
/** `fin` llega una vez, con lo último que se ha oído. `aviso`: lo que dijo el navegador, para saber qué ha pasado. */
export interface Escucha { texto(x: string): void; fin(x: string, e?: FalloOido, aviso?: string): void }
/** Lo que tarda en darse por terminada la frase, y lo que se espera a que empiece a hablar. */
export const CALLA = 1800, ESPERA = 10000;
/** Android repite lo anterior en cada trozo; Safari va alargando uno solo. */
export const une = (l: string[]) => l.map((x) => x.trim()).filter(Boolean).reduce((a, x) => (x.toLowerCase().startsWith(a.toLowerCase()) ? x : a.toLowerCase().endsWith(x.toLowerCase()) ? a : `${a} ${x}`), '').trim();
/** Empieza a escuchar. Devuelve cómo parar. En la web hay que llamarla directamente desde el toque. */
export function escucha(f: Escucha, palabras: string[] = []): () => void {
  let vivo = true, ult = ''; const texto = (x: string) => { if (vivo && x.trim()) { ult = x.trim(); f.texto(ult); } }, fin = (e?: FalloOido, aviso?: string) => { if (!vivo) return; vivo = false; f.fin(ult, ult ? undefined : e ?? 'nada', aviso); };
  if (ES_APP) {
    let quita = () => {}; const cierra = (e?: FalloOido, a?: string) => { quita(); fin(e, a); };
    (async () => { try { const { Oido } = await import('@tudons/gps'), a = await Oido.addListener('texto', (x) => texto(x.texto)), b = await Oido.addListener('fin', () => cierra()); quita = () => { a.remove(); b.remove(); }; await Oido.empezar({ palabras }); } catch (e) { const c = (e as { code?: string })?.code; cierra(c === 'DENEGADO' ? 'permiso' : 'no', c); } })();
    return () => { import('@tudons/gps').then(({ Oido }) => Oido.parar()).catch(() => cierra()); };
  }
  // El dictado de Safari a veces acaba sin dar el resultado final, sin haber oído nada o sin avisar de que ha acabado (WebKit 321436 y otros).
  // Por eso se guarda siempre lo último oído, el silencio se mide aquí, cada intento usa un dictado nuevo y ninguno puede quedarse colgado.
  const R = Rec()!; let r: Web | null = null, n = 0, reloj: ReturnType<typeof setTimeout> | undefined, aviso = ''; const tope = setTimeout(() => acaba(), 60000);
  const limpia = () => { clearTimeout(reloj); clearTimeout(tope); const x = r; r = null; if (x) { x.onresult = x.onerror = x.onend = x.onstart = x.onaudiostart = x.onspeechstart = null; try { x.abort(); } catch { /* ya había acabado */ } } };
  const acaba = (e?: FalloOido) => { if (!vivo) return; limpia(); fin(e, aviso); }, en = (ms: number) => { clearTimeout(reloj); reloj = setTimeout(() => cierra(), ms); };
  // Se pide el final y se da un momento por si mejora el texto; llegue o no, se acaba.
  const cierra = () => { clearTimeout(reloj); const x = r; if (!x) return acaba(); x.onend = () => acaba(); reloj = setTimeout(() => acaba(), 700); try { x.stop(); } catch { acaba(); } };
  const prueba = () => {
    if (!vivo) return; const x = new R(), k = ++n; r = x; x.lang = 'es-ES'; x.interimResults = true; x.continuous = k % 2 === 1; let mal = '';
    const late = () => { if (!ult) en(ESPERA); }; x.onstart = late; x.onaudiostart = late; x.onspeechstart = late;
    x.onresult = (e) => { const t = une(Array.from(e.results, (y) => y[0].transcript)); if (t) { texto(t); en(CALLA); } };
    x.onerror = (e) => { mal = e.error; aviso = e.error; };
    x.onend = () => { if (ult) return acaba(); if (/not-allowed|service|language/.test(mal)) return acaba('permiso'); if (k >= 4) return acaba(mal && mal !== 'no-speech' && mal !== 'aborted' ? 'no' : 'nada'); r = null; setTimeout(prueba, 200); };
    try { x.start(); } catch (e) { aviso = (e as Error).name; r = null; if (k >= 4) return acaba('no'); setTimeout(prueba, 300); }
  };
  en(25000); prueba(); return cierra;
}
