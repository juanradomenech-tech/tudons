import type { PuntoGeo } from '@tudons/core';
/** Punto a x/y metros de un origen inventado. */
export const en = (x: number, y: number, ele: number | null = 0): PuntoGeo => ({ lat: 40 + y / 111195, lon: -1 + x / (111195 * Math.cos((40 * Math.PI) / 180)), ele });
export const recta = (metros: number, alt: (m: number) => number | null, paso = 25) =>
  Array.from({ length: Math.round(metros / paso) + 1 }, (_, i) => en(i * paso, 0, alt(i * paso)));
