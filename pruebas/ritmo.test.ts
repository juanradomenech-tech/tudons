import { describe, expect, it } from 'vitest';
import type { Salida } from '../src/lib/salidas';
import { buscarPuertos, crearRecorrido, enKm } from '@tudons/core';
import { aguanta, ajustar, edicion, ftpCorto, GRUPO, planRitmo, rueda, sostenido, tabla, tramos, velocidad, type Tramo } from '../src/lib/ritmo';
/** `f`: altitud según el km. Un punto cada 100 m hacia el norte. */
const ruta = (km: number, f: (k: number) => number) => crearRecorrido(Array.from({ length: km * 10 + 1 }, (_, i) => ({ lat: 40 + i * 0.0008993, lon: 0, ele: f(i / 10) })));
const T = (p: number): Tramo => ({ km: 0, largo: 100, p, ro: 1.2 }), b = { masa: 80, aire: 0.32, tope: 55 };
const onda = (k: number) => 300 + (k % 40 < 10 ? (k % 40) * 60 : k % 40 < 20 ? 600 - (k % 40 - 10) * 60 : 0), larga = ruta(120, onda);
describe('ritmo por tramos', () => {
  it('la física cuadra con valores conocidos', () => { expect(velocidad(200, T(0), b) * 3.6).toBeCloseTo(34.2, 0); expect(velocidad(250, T(0.08), b) * 3.6).toBeGreaterThan(11.5); expect(velocidad(250, T(0.08), b) * 3.6).toBeLessThan(13.5); expect(velocidad(0, T(-0.1), b) * 3.6).toBeCloseTo(55, 5); });
  it('en grupo se va más rápido en llano y casi igual en un puerto duro', () => { const v = (p: number, k: number) => velocidad(200, T(p), { ...b, aire: b.aire * k }); expect(v(0, GRUPO) / v(0, 1)).toBeGreaterThan(1.1); expect(v(0.09, GRUPO) / v(0.09, 1)).toBeLessThan(1.02); });
  it('sube más fuerte que en llano y descansa bajando', () => { const q = rueda(tramos(larga), 150, b); expect(Math.max(...q.w)).toBeGreaterThan(165); expect(Math.min(...q.w)).toBeLessThan(10); expect(q.norm).toBeGreaterThan(q.media); expect(q.en.at(-1)).toBeCloseTo(q.seg, 6); });
  it('manda lo que ya se ha hecho tantas horas; sin eso, la tabla', () => { expect(tabla(1)).toBeGreaterThan(tabla(3)); expect(tabla(3)).toBeGreaterThan(tabla(6)); expect(aguanta(4, 200)).toMatchObject({ de: null }); const h = { h: 4.4, w: 190, t: 1 }; expect(aguanta(4.38, 180, [h])).toEqual({ w: 190, de: h }); expect(aguanta(5, 180, [h]).de).toBeNull(); expect(aguanta(4, 300, [h]).de).toBeNull(); });
  it('clava el tiempo objetivo y dice cuándo es demasiado', () => {
    const d = { r: larga, ftp: 220, bici: b }, p = planRitmo({ ...d, objetivoSeg: 4.6 * 3600 }); expect(p.objetivo!.ruta.seg / 3600).toBeCloseTo(4.6, 1); expect(p.objetivo!.puertos).toHaveLength(3); expect(p.posible.ruta.media / p.posible.aguanta.w).toBeCloseTo(1, 1);
    const duro = planRitmo({ ...d, objetivoSeg: p.posible.ruta.seg * 0.9 }).objetivo!; expect(duro.ruta.media).toBeGreaterThan(duro.aguanta.w); expect(planRitmo({ ...d, objetivoSeg: 2 * 3600 })).toMatchObject({ objetivo: null, imposible: true }); expect(planRitmo(d).objetivo).toBeNull();
    for (const q of p.posible.puertos) { expect(q.w).toBeLessThanOrEqual(p.tope); expect(q.w).toBeGreaterThan(p.posible.ruta.llano); }
  });
  it('suave, medio y fuerte: más vatios y menos tiempo, y nunca por encima de lo que se aguanta', () => { const q = planRitmo({ r: larga, ftp: 200, bici: b }), [s, m, f] = (['suave', 'medio', 'fuerte'] as const).map(q.a); expect(s.ruta.media).toBeLessThan(m.ruta.media); expect(m.ruta.media).toBeLessThan(f.ruta.media); expect(f.ruta.media).toBeLessThan(q.posible.ruta.media); expect(s.ruta.seg).toBeGreaterThan(m.ruta.seg); expect(m.ruta.seg).toBeGreaterThan(f.ruta.seg); expect(m.ruta.media / m.aguanta.w).toBeCloseTo(0.85, 1); });
  it('recupera la resistencia al aire de unas salidas hechas con ella', () => {
    const real = { masa: 72 + 7.5, aire: 0.21, tope: 52 }, l = [ruta(60, onda), ruta(80, () => 100), ruta(45, (k) => 100 + 20 * k), larga].map((r, i) => { const q = rueda(tramos(r), 130 + i * 15, real); return { r, w: q.media, seg: q.seg }; }), a = ajustar(l, 72);
    expect(a.n).toBe(4); expect(a.bici.aire).toBeCloseTo(0.21, 1); expect(a.error!).toBeLessThan(0.02); expect(ajustar(l.slice(0, 2), 72)).toMatchObject({ error: null, bici: { aire: 0.3 } });
  });
  it('lo que ya hizo nunca sale imposible, aunque el FTP del perfil se quede corto', () => {
    const ahora = Date.UTC(2026, 11, 29), dia = { masa: 65.5, aire: 0.1, tope: 52 }, q = rueda(tramos(larga), 165, dia), s = { id: 'a', inicio: ahora / 1000 - 280 * 86400, resumen: { distanciaKm: larga.distanciaKm, marcha: q.seg, wMedia: q.media, wNorm: q.media * 1.17 }, trazo: { km: larga.km, lat: larga.lat, lon: larga.lon } } as unknown as Salida, e = edicion({ recorrido: larga }, [s], { ...dia, aire: 0.2 }, ahora)!;
    expect(e.seg).toBeCloseTo(q.seg, 0); expect(e.aire!).toBeCloseTo(0.1, 1); const p = planRitmo({ r: larga, ftp: 150, bici: { ...dia, aire: e.aire! }, hechos: sostenido([s], ahora), objetivoSeg: Math.round(q.seg) }); expect(p.imposible).toBe(false); expect(p.objetivo!.ruta.media / p.objetivo!.aguanta.w).toBeLessThan(1.01); expect(p.objetivo!.aguanta.de).not.toBeNull();
    expect(ftpCorto([s], 150, ahora)).not.toBeNull(); expect(ftpCorto([s], 280, ahora)).toBeNull(); expect(e.puertos.size).toBe(0);
    const h = { ...s, resumen: { ...s.resumen, mejores: { 3600: 194 } } } as Salida; expect(ftpCorto([h], 180, ahora)).toMatchObject({ w: 194, hora: true }); const p0 = buscarPuertos(larga)[0], a = enKm(larga, p0.iniKm), z = enKm(larga, p0.finKm), c = { ...s, resumen: { ...s.resumen, puertos: [{ ...p0, w: 200, seg: 1800, ini: [a.lat, a.lon], fin: [z.lat, z.lon] }] } } as unknown as Salida; expect(edicion({ recorrido: larga }, [c], { ...dia, aire: 0.2 }, ahora)!.puertos.get(p0.iniKm)).toEqual({ w: 200, seg: 1800 });
  });
});
