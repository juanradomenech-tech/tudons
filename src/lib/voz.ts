import { ES_APP } from './nativo';
/** Qué avisos quiere en ruta. Es de cada aparato. La voz viene encendida en el iPhone y apagada en la web. */
export interface AvisosRuta { voz: boolean; comer: boolean }
const K = 'tudons-avisos-ruta';
export const leeAvisos = (): AvisosRuta => { try { return { voz: ES_APP, comer: true, ...(JSON.parse(localStorage.getItem(K) ?? '{}') as Partial<AvisosRuta>) }; } catch { return { voz: ES_APP, comer: true }; } };
export const ponAvisos = (a: AvisosRuta) => { try { localStorage.setItem(K, JSON.stringify(a)); } catch { /* sin almacén */ } };
/** Dice una frase. `ya`: corta la anterior, para que en la prueba rápida no se acumulen. False si este aparato no puede. */
export async function decir(texto: string, { golpes = 0, espera = 0, ya = false } = {}): Promise<boolean> {
  if (ES_APP) { try { const { Voz } = await import('@tudons/gps'); if (ya) await Voz.callar(); await Voz.decir({ texto, golpes, espera }); return true; } catch { return false; } }
  if (!('speechSynthesis' in window)) return false; if (ya) speechSynthesis.cancel();
  const f = new SpeechSynthesisUtterance(texto); f.lang = 'es-ES'; f.rate = 0.95; const v = speechSynthesis.getVoices().find((x) => x.lang === 'es-ES'); if (v) f.voice = v; speechSynthesis.speak(f); return true;
}
const n = (x: number, uno: string, varios: string) => `${x} ${x === 1 ? uno : varios}`;
/** Para oírlo de un tirón: desde dos minutos, sin segundos. */
export function duracionVoz(seg: number): string {
  const s = Math.round(Math.abs(seg)); if (s < 60) return n(s, 'segundo', 'segundos'); if (s < 120) return s === 60 ? '1 minuto' : `1 minuto y ${n(s - 60, 'segundo', 'segundos')}`;
  const m = Math.round(s / 60); if (m < 60) return n(m, 'minuto', 'minutos'); const h = Math.floor(m / 60); return `${n(h, 'hora', 'horas')}${m % 60 ? ` y ${n(m % 60, 'minuto', 'minutos')}` : ''}`;
}
