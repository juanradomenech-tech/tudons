import { ES_APP } from './nativo';
/** Dictar. En la app, dentro del iPhone; en la web, con el dictado del navegador, que puede mandar la voz a Apple o a Google: se avisa. */
interface Web { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }
const Rec = () => { const v = window as unknown as { SpeechRecognition?: new () => Web; webkitSpeechRecognition?: new () => Web }; return v.SpeechRecognition ?? v.webkitSpeechRecognition; };
export const HAY_OIDO = ES_APP || (typeof window !== 'undefined' && !!Rec());
export type FalloOido = 'permiso' | 'nada' | 'no';
export interface Escucha { texto(x: string): void; fin(e?: FalloOido): void }
/** Empieza a escuchar. Devuelve cómo parar. En la web hay que llamarla directamente desde el toque. */
export function escucha(f: Escucha, palabras: string[] = []): () => void {
  let vivo = true, algo = false; const texto = (x: string) => { if (vivo && x.trim()) { algo = true; f.texto(x.trim()); } }, fin = (e?: FalloOido) => { if (!vivo) return; vivo = false; f.fin(e ?? (algo ? undefined : 'nada')); };
  if (ES_APP) {
    let quita = () => {}; const cierra = (e?: FalloOido) => { quita(); fin(e); };
    (async () => { try { const { Oido } = await import('@tudons/gps'), a = await Oido.addListener('texto', (x) => texto(x.texto)), b = await Oido.addListener('fin', () => cierra()); quita = () => { a.remove(); b.remove(); }; await Oido.empezar({ palabras }); } catch (e) { const c = (e as { code?: string })?.code; cierra(c === 'DENEGADO' ? 'permiso' : 'no'); } })();
    return () => { import('@tudons/gps').then(({ Oido }) => Oido.parar()).catch(() => cierra()); };
  }
  const R = Rec()!, r = new R(); let mal: FalloOido | undefined; r.lang = 'es-ES'; r.interimResults = true; r.continuous = false;
  r.onresult = (e) => texto(Array.from(e.results, (x) => x[0].transcript.trim()).join(' ')); r.onerror = (e) => { mal = /not-allowed|service/.test(e.error) ? 'permiso' : e.error === 'no-speech' || e.error === 'aborted' ? undefined : 'no'; }; r.onend = () => fin(mal);
  try { r.start(); } catch { setTimeout(() => fin('no')); } return () => { try { r.stop(); } catch { fin(); } };
}
