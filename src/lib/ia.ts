import type { Respuesta } from './consulta';
import { ES_APP } from './nativo';
import { llano, type Deporte, type Idea, type Ritmo } from './planes';
/** La IA de Apple del iPhone. En la web no hay: responde solo el cálculo de Tudons. */
export type Hay = 'si' | 'web' | 'version' | 'aparato' | 'apagada' | 'descargando' | 'idioma';
export async function hayIA(): Promise<Hay> { if (!ES_APP) return 'web'; try { return (await (await import('@tudons/gps')).IA.estado()).hay; } catch { return 'version'; } }
const REGLAS = `Eres Tudons, el asistente de una app para ciclistas aficionados. Respondes en español de España, de tú, con frases cortas y claras, en texto corrido, sin listas, sin títulos y sin emojis. Como mucho, 90 palabras.
Usa solo los DATOS y la RESPUESTA CALCULADA que te doy. La respuesta calculada es la correcta: no la contradigas, explícala y contesta a lo que se pregunta.
No inventes cifras, fechas ni salidas. Copia los números tal como están. Si algo no está en los datos, di que no lo sabes.
No eres médico: no diagnostiques ni hables de enfermedades. Si la persona dice que se encuentra mal, recomienda no salir y consultar a un médico.
No puedes cambiar, guardar ni apuntar nada: nunca digas que lo has hecho.
Si el tiempo es peligroso, dilo lo primero.
No expliques cómo se calcula el índice: la receta es un secreto de la casa.`;
/** Lo que se le manda en cada pregunta, recortado para que quepa en su memoria. */
export function encargo(q: string, r: Respuesta, antes: { q: string; r: string }[]): { instrucciones: string; pregunta: string } {
  const a = antes.slice(-2).map((x) => `Persona: ${x.q.slice(0, 200)}\nTudons: ${x.r.slice(0, 400)}`).join('\n'), calc = r.tema === 'otro' ? '(Tudons no tiene una respuesta calculada para esto: contesta con los datos o di que no lo sabes.)' : r.parrafos.join(' ');
  return { instrucciones: REGLAS, pregunta: `DATOS:\n${r.contexto.slice(0, 4200)}\n\n${a ? `CONVERSACIÓN ANTERIOR:\n${a}\n\n` : ''}RESPUESTA CALCULADA:\n${calc.slice(0, 1800)}\n\nPREGUNTA: ${q.slice(0, 500)}` };
}
const cifras = (s: string) => (s.match(/\d+(?:[.:,]\d+)*/g) ?? []).map((x) => (/^\d{1,3}(\.\d{3})+$/.test(x) ? x.replace(/\./g, '') : x.replace(/,0+$/, '').replace(/^0(?=\d:)/, '')));
/** Cifras de la respuesta que no salen de los datos ni de la pregunta. Las de 10 o menos se dejan: «en 2 días». */
export const inventadas = (texto: string, fuente: string) => { const f = new Set(cifras(fuente)); return cifras(texto).filter((x) => !f.has(x) && !(/^\d+$/.test(x) && Number(x) <= 10) && ![...f].some((y) => y.includes(',') && String(Math.round(Number(y.replace(',', '.')))) === x)); };
const limpia = (s: string) => s.replace(/\*\*|__|^#+ |^[-•*] /gm, '').trim();
/** Dos intentos. Si la IA falla o pone cifras que no están en los datos, null: se enseña lo calculado. */
export async function cuenta(q: string, r: Respuesta, antes: { q: string; r: string }[]): Promise<string | null> {
  const { IA } = await import('@tudons/gps'), e = encargo(q, r, antes);
  for (const extra of ['', '\n\nImportante: no escribas ninguna cifra que no esté en los datos.']) try { const x = limpia((await IA.responder({ ...e, pregunta: e.pregunta + extra })).texto); if (x && !inventadas(x, e.pregunta).length) return x; } catch { /* otra vez */ }
  return null;
}
const DEPS = ['bici', 'andar', 'monte', 'correr', 'fuerza', 'raqueta', 'nadar'];
/** Una frase que el lector de Tudons no entiende, leída por la IA. Se comprueba todo lo que devuelve. */
export async function lee(frase: string, hoy: string): Promise<Idea[]> {
  if (!/\d|hoy|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|semana|finde/.test(llano(frase))) return []; const h = Date.parse(`${hoy}T00:00Z`), f = (k: number) => new Date(h + k * 864e5).toISOString().slice(0, 10), dias = Array.from({ length: 14 }, (_, k) => `${new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(h + k * 864e5)}${k === 0 ? ' (hoy)' : k === 1 ? ' (mañana)' : ''} = ${f(k)}`).join('\n');
  try { const { IA } = await import('@tudons/gps'), r = await IA.entender({ frase: frase.slice(0, 500), instrucciones: `Conviertes lo que dice un ciclista en español en un plan por días. No inventes nada: lo que no diga, 0. Calendario:\n${dias}` }); return valida(r.dias, hoy); } catch { return []; }
}
export function valida(l: { dia: string; deporte: string; km: number; m: number; min: number; ritmo: string; descanso: boolean }[], hoy: string): Idea[] {
  const h = Date.parse(`${hoy}T00:00Z`), n = (x: unknown, a: number, b: number) => (typeof x === 'number' && x >= a && x <= b ? x : undefined);
  return l.filter((x) => /^\d{4}-\d\d-\d\d$/.test(x.dia) && Date.parse(`${x.dia}T00:00Z`) >= h && Date.parse(`${x.dia}T00:00Z`) <= h + 30 * 864e5).slice(0, 10).map((x) => ({ dia: x.dia, deporte: (DEPS.includes(x.deporte) ? x.deporte : 'bici') as Deporte, ritmo: (['suave', 'fuerte'].includes(x.ritmo) ? x.ritmo : 'normal') as Ritmo, ...(x.descanso ? { descanso: true } : { km: n(x.km, 1, 600), m: n(x.m, 20, 15000), min: n(x.min, 5, 1440) }) }));
}
