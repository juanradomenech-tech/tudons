import { beforeEach, describe, expect, it, vi } from 'vitest';
const dice = vi.hoisted(() => ({ l: [] as (string | Error)[], pide: [] as string[], dias: [] as unknown[] }));
vi.mock('@tudons/gps', () => ({ IA: { estado: async () => ({ hay: 'si' }), responder: async ({ pregunta }: { pregunta: string }) => { dice.pide.push(pregunta); const x = dice.l.shift(); if (!x || x instanceof Error) throw x ?? new Error(); return { texto: x }; }, entender: async () => ({ dias: dice.dias }) } }));
import { cuenta, hayIA, lee } from '../src/lib/ia';
const r = { tema: 'estado', parrafos: ['Tu Índice Tudons es 50.'], plan: [], sim: null, contexto: 'Frescura −12.' } as never;
beforeEach(() => { dice.l = []; dice.pide = []; });
describe('lo que cuenta la IA', () => {
  it('pasa si sus cifras están en los datos, sin adornos', async () => { dice.l = ['**Tu índice es 50** y tu frescura, −12.']; expect(await cuenta('¿Cómo estoy?', r, [])).toBe('Tu índice es 50 y tu frescura, −12.'); expect(dice.pide[0]).toMatch(/Índice Tudons es 50[\s\S]*PREGUNTA: ¿Cómo estoy\?/); });
  it('si inventa, se repite una vez; si vuelve a inventar o falla, manda lo calculado', async () => { dice.l = ['Tu índice es 64.', 'Tu índice es 50.']; expect(await cuenta('x', r, [])).toBe('Tu índice es 50.'); dice.l = ['Tu índice es 64.', 'Son 88.']; expect(await cuenta('x', r, [])).toBeNull(); dice.l = [new Error(), new Error()]; expect(await cuenta('x', r, [])).toBeNull(); });
  it('solo lee planes de frases con días o cifras', async () => { dice.dias = [{ dia: '2027-01-02', deporte: 'bici', km: 60, m: 0, min: 0, ritmo: 'suave', descanso: false }]; expect(await lee('cuéntame un chiste', '2027-01-01')).toEqual([]); expect(await lee('mañana me curro sesenta', '2027-01-01')).toMatchObject([{ km: 60, ritmo: 'suave' }]); });
  it('en la web no hay IA', async () => expect(await hayIA()).toBe('web'));
});
