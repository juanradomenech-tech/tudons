import { describe, expect, it } from 'vitest';
import { ofende } from '../src/lib/filtro';
describe('filtro del chat', () => {
  it('para insultos y amenazas', () => { for (const x of ['Eres un GILIPOLLAS', 'hijo de puta', 'te voy a matar', 'cabrón', 'fuck you']) expect(ofende(x), x).toBe(true); });
  it('deja pasar lo normal de una marcha', () => { for (const x of ['¡Ánimo, campeón!', 'Me mata esta subida', 'Voy reventado', 'Paro en Moratalla', 'Puerto de la Carrasqueta', 'Zorraquín en 5 km', 'necesito ayuda']) expect(ofende(x), x).toBe(false); });
});
