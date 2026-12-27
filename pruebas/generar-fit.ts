/** Crea los FIT inventados que usa la prueba en navegador. Uso: npx vite-node pruebas/generar-fit.ts */
import { mkdirSync, writeFileSync } from 'node:fs';
import { zipSync } from 'fflate';
import { crearFit } from './fit';
const alt = (m: number) => 100 + Math.max(0, Math.min(400, (m - 5000) * 0.05)), d = 'pruebas/fit-web'; mkdirSync(d, { recursive: true });
const w = (s: number) => (s > 625 && s < 1625 ? 280 : 170) + (s % 7) * 4, t0 = Date.UTC(2026, 11, 20, 8);
writeFileSync(`${d}/garmin.zip`, zipSync({ '123_ACTIVITY.fit': crearFit({ alt, w, inicio: t0, pausa: [2000, 2300] }) }));
writeFileSync(`${d}/reloj.fit`, crearFit({ alt, fc: (s) => 120 + Math.round(30 * Math.min(1, s / 1500)) + (s % 5), inicio: t0 + 15000, marca: 23 }));
writeFileSync(`${d}/anterior.fit`, crearFit({ alt, w, fc: () => 150, vel: 7, inicio: t0 - 7 * 86400000 }));
writeFileSync(`${d}/rodillo.fit`, crearFit({ gps: false, w, fc: () => 140, vel: 0, seg: 1800, inicio: t0 - 3 * 86400000 }));
writeFileSync(`${d}/roto.fit`, new TextEncoder().encode('esto no es un fit'));
