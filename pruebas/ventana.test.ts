import { expect, it } from 'vitest';
import { ventana } from '../src/lib/pico';
it('mes, quincena y semana de un día', () => { expect(ventana('2027-02-20', 'mes')).toEqual(['2027-02-01', '2027-02-28']); expect(ventana('2027-02-20', 'quincena')).toEqual(['2027-02-16', '2027-02-28']); expect(ventana('2026-12-15', 'quincena')).toEqual(['2026-12-01', '2026-12-15']); expect(ventana('2027-01-01', 'semana')).toEqual(['2026-12-28', '2027-01-03']); expect(ventana('2027-01-03', 'semana')).toEqual(['2026-12-28', '2027-01-03']); });
