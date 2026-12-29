import type { TipoPunto } from '@tudons/core';
const trazos: Record<TipoPunto, string> = {
  avituallamiento: 'M9 3h6M10 3v3l-2 3v11a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V9l-2-3V3M8 13h8',
  bar: 'M5 9h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5V9zM17 10.5h1.500a2.500 2.500 0 0 1 0 5H17M9 3v2.500M13 3v2.500',
  gasolinera: 'M5 21V5a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v16M3.500 21h12M5 10h9M14 12h2a1.500 1.500 0 0 1 1.500 1.500V17a1.500 1.500 0 0 0 3 0V9l-3-3',
  fuente: 'M12 3.500s6 6.300 6 10.500a6 6 0 0 1-12 0c0-4.200 6-10.500 6-10.500z',
  control: 'M5 12l4.5 4.5L19 7',
  corte: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  animar: 'M4 10v4h3l8 5V5L7 10H4zM18.5 9a4 4 0 0 1 0 6',
  otro: 'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.800 7 11 7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
};
export const Icono = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
export const IconoTipo = ({ tipo }: { tipo: TipoPunto }) => <Icono d={trazos[tipo]} />;
/** Bola 8: la marca de las apps de Juanra. */
export const Marca = () => <svg className="bola" viewBox="0 0 32 32" aria-hidden="true"><defs><radialGradient id="bola8" cx="34%" cy="26%" r="80%"><stop offset="0" stopColor="#8a8a8a" /><stop offset=".35" stopColor="#3a3a3a" /><stop offset="1" stopColor="#151515" /></radialGradient><clipPath id="bola8c"><circle cx="16" cy="16" r="15.4" /></clipPath></defs><circle cx="16" cy="16" r="15.4" fill="url(#bola8)" /><g clipPath="url(#bola8c)"><path d="M0 10.6C6 9 10 9 16 10.6S26 12.2 32 10.6V32H0Z" fill="#f4f4f4" /><path d="M0 16.6C6 15 10 15 16 16.6S26 18.2 32 16.6V32H0Z" fill="#6cc5ff" /><path d="M0 22.6C6 21 10 21 16 22.6S26 24.2 32 22.6V32H0Z" fill="#ff671f" /></g><g transform="translate(12.9 12.9) rotate(-135) scale(.9592 1) rotate(135) translate(-16 -16)"><circle cx="16" cy="16" r="9" fill="#fff" stroke="#0b0b0b" strokeWidth="1.5" /></g><g transform="translate(12.9 12.9) rotate(5) scale(.96) translate(-16 -16)"><text x="16" y="20.7" textAnchor="middle" fontFamily="Barlow Condensed, Arial, sans-serif" fontWeight="800" fontSize="13.4" fill="#000">8</text></g></svg>;
/** Menú inferior del móvil. */
const menu = { eventos: 'M5 21V4M5 5h13l-3 4 3 4H5', salidas: 'M5.500 20a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM18.500 20a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM5.500 16.500l4-8h6l3 8M9.500 8.500l4 7M14 5h2.500l-1 3.500', cuerpo: 'M3 12h4l2.500-7 5 14 2.500-7h4', conectores: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4', perfil: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 21a7.500 7.500 0 0 1 15 0' };
export const IconoMenu = ({ k }: { k: keyof typeof menu }) => <Icono d={menu[k]} />;
