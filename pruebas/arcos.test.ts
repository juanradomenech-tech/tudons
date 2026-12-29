import { expect, it } from 'vitest';
import { franja } from '../src/componentes/Arcos';
const l = Array.from({ length: 28 }, (_, i) => 60 + (i % 5) - 2);
it('sitúa cada noche en la franja de cada uno', () => {
  expect(franja(60, l, 1)).toMatchObject({ punto: 0.5, como: 'normal' }); expect(franja(70, l, 1)).toMatchObject({ como: 'alto', punto: 0.97 }); expect(franja(52, l, 1)!.como).toBe('bajo'); expect(franja(60, l.slice(0, 6), 1)).toBeNull();
  expect(franja(62, [...l, 90, 95, 99], 1)!.como).toBe('normal'); const z = franja(63, l, 1)!; expect(z.punto > z.banda[1]).toBe(z.como === 'alto');
});
