import type { TipoPunto } from '@tudons/core';
const trazos: Record<TipoPunto, string> = {
  avituallamiento: 'M9 3h6M10 3v3l-2 3v11a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V9l-2-3V3M8 13h8',
  control: 'M5 12l4.5 4.5L19 7',
  corte: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  animar: 'M4 10v4h3l8 5V5L7 10H4zM18.5 9a4 4 0 0 1 0 6',
  otro: 'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.800 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
};
export const Icono = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
export const IconoTipo = ({ tipo }: { tipo: TipoPunto }) => <Icono d={trazos[tipo]} />;
export const Marca = () => <svg viewBox="64 116 384 256" width="33" height="22" aria-hidden="true"><path d="M64 372 256 116l192 256h-88L256 236 152 372Z" fill="var(--ala)" /><path d="M152 372 256 236l104 136h-54l-50-66-50 66Z" fill="#fff" /><path d="m206 372 50-66 50 66Z" fill="#c66f82" /></svg>;
