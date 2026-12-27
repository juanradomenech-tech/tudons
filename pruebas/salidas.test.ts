import { describe, expect, it } from 'vitest';
import { gzipSync, zipSync } from 'fflate';
import { carga, deriva, desempaquetar, leerSalida, mejoresPotencias, mismaSalida, mismoPuerto, ponerPulso, porSegundo, potenciaNormalizada, resumir, tiempoEnZonas, usoMarchas, LIMITES_FC, type Actividad, type Grabacion } from '@tudons/core';
import { crearFit } from './fit';

const lee = (b: Uint8Array, n = 'a.fit') => leerSalida({ archivo: n, bytes: b });
const res = (a: Actividad) => resumir({ ...a.grabacion, id: 'x', importado: 0 } as Grabacion, a.series);

describe('leer FIT', () => {
  const a = lee(crearFit({ w: () => 200, fc: () => 150 }));
  it('trae todos los datos y el dispositivo', () => {
    expect(a.grabacion).toMatchObject({ formato: 'fit', marca: 'Garmin', dispositivo: 'Edge 840', deporte: 'cycling', duracion: 3600, tiene: { gps: true, fc: true, w: true, cad: true } });
    expect(a.grabacion.inicio).toBe(Date.UTC(2027, 0, 10, 8) / 1000);
    expect(a.series.lat[0]).toBeCloseTo(40, 4); expect(a.series.km.at(-1)).toBeCloseTo(28.8, 1);
  });
  it('resumen de una hora constante', () => {
    const r = res(a);
    expect(r).toMatchObject({ wMedia: 200, fcMedia: 150, desnivel: 0, desnivelPropio: true });
    expect(r.wNorm).toBeCloseTo(200, 3); expect(r.marcha).toBe(3600); expect(r.velMedia).toBeCloseTo(28.8, 1); expect(r.kj).toBeCloseTo(720, 0); expect(r.cadMedia).toBe(85);
    expect(r.mejores[1200]).toBeCloseTo(200, 3); expect(r.deriva).toBeCloseTo(0, 5);
  });
  it.each([['otro orden de bytes', { bigEndian: true }], ['hora comprimida', { comprimido: true }], ['campos de otras apps', { extra: true }]])('entiende %s', (_, o) => { const x = lee(crearFit({ seg: 700, w: () => 200, fc: () => 150, ...o })); expect(x.series.t).toHaveLength(701); expect(x.series.t.at(-1)).toBe(700); expect(x.series.w[500]).toBe(200); expect(x.series.fc[699]).toBe(150); expect(x.series.temp[3]).toBe(15); });
  it('sin potencia ni pulso no inventa nada', () => {
    const r = res(lee(crearFit({}))); expect(r.wMedia).toBeNaN(); expect(r.wNorm).toBeNaN(); expect(r.fcMedia).toBeNaN(); expect(r.mejores).toEqual({}); expect(r.kj).toBe(0);
  });
  it('las medias usan la energía acumulada aunque se pierdan mensajes', () => {
    const w = (s: number) => (s % 4 === 0 ? 400 : 100), a = lee(crearFit({ w, pierde: 4, ftp: 240 })), r = res(a);
    expect(a.grabacion.ajustes?.ftp).toBe(240); expect(r.wMedia).toBeLessThan(110); // descuadre del 75 %: se descarta la energía
    const v = (s: number) => (s % 10 === 0 ? 200 : 100), q = res(lee(crearFit({ w: v, pierde: 10 }))); expect(q.wMedia).toBeCloseTo(110, 0); expect(q.mejores[300]).toBeCloseTo(110, 0); expect(q.mejores[5]).toBeLessThanOrEqual(200);
  });
  it('cambio electrónico: tiempo con cada plato y piñón, y batería', () => {
    const a = lee(crearFit({ marchas: [[0, 37, 21], [1000, 50, 15], [3000, 50, 13]] })), u = usoMarchas(a.series, a.grabacion.extra!.marchas!);
    expect(u.platos).toEqual([{ dientes: 37, seg: 999 }, { dientes: 50, seg: 2601 }]); expect(u.pinones).toEqual([{ dientes: 13, seg: 601 }, { dientes: 15, seg: 2000 }, { dientes: 21, seg: 999 }]); expect(a.grabacion.extra).toMatchObject({ bateria: [73, 55], tempMin: 15, tempMax: 15 });
  });
  it('un pulso a 0 es un sensor sin señal', () => { const x = lee(crearFit({ fc: () => 0 })); expect(x.grabacion.tiene.fc).toBe(false); });
  it('la pausa no cuenta como tiempo en marcha', () => { const r = res(lee(crearFit({ pausa: [1000, 1600], w: () => 200 }))); expect(r.marcha).toBeCloseTo(3000, -1); expect(r.wMedia).toBeCloseTo(200, 5); expect(r.total).toBe(3600); });
  it('un hueco de GPS no cambia la distancia ni parte la salida', () => { const x = lee(crearFit({ sinGps: [1000, 1300] })); expect(x.series.lat[1100]).toBeNaN(); expect(res(x).distanciaKm).toBeCloseTo(28.8, 1); });
  it('rodillo: sin GPS también vale', () => { const r = res(lee(crearFit({ gps: false, w: () => 180 }))); expect(r.puertos).toEqual([]); expect(r.wMedia).toBe(180); });
  it('usa el desnivel del dispositivo y mide los puertos', () => {
    const r = res(lee(crearFit({ alt: (m) => 100 + Math.max(0, Math.min(400, (m - 5000) * 0.05)), w: (s) => (s > 625 && s < 1625 ? 280 : 150), fc: () => 160, vel: 8 })));
    expect(r.desnivel).toBe(321); expect(r.puertos).toHaveLength(1);
    const p = r.puertos[0]; expect(p.seg).toBeGreaterThan(960); expect(p.seg).toBeLessThan(1040); expect(p.w).toBeGreaterThan(270); expect(p.vam).toBeCloseTo(1440, -2); expect(p.fc).toBe(160);
  });
});

describe('otros archivos', () => {
  const fit = crearFit({ seg: 100 });
  it('abre ZIP y GZ', () => {
    expect(desempaquetar('x.zip', zipSync({ 'c/act.fit': fit, 'nota.txt': new Uint8Array([1]) })).map((x) => x.archivo)).toEqual(['act.fit']);
    expect(lee(desempaquetar('x.fit.gz', gzipSync(fit))[0].bytes).grabacion.duracion).toBe(100);
  });
  it('lee GPX con pulso, cadencia y potencia', () => {
    const p = Array.from({ length: 60 }, (_, i) => `<trkpt lat="40" lon="${-1 + i * 1e-4}"><ele>5</ele><time>2027-01-01T08:00:${String(i).padStart(2, '0')}Z</time><extensions><power>210</power><a:TrackPointExtension><a:hr>140</a:hr><a:cad>90</a:cad></a:TrackPointExtension></extensions></trkpt>`).join('');
    const a = lee(new TextEncoder().encode(`<?xml version="1.0"?><gpx creator="Garmin Connect" xmlns:a="x"><trk><name>Ruta</name><trkseg>${p}</trkseg></trk></gpx>`));
    expect(a.grabacion).toMatchObject({ formato: 'gpx', nombre: 'Ruta', marca: 'Garmin', duracion: 59 }); expect(a.series.w[5]).toBe(210); expect(a.series.fc[5]).toBe(140); expect(a.series.vel[30]).toBeCloseTo(30.7, 0);
  });
  it.each([['texto', 'hola que tal, esto no vale', 'formato'], ['GPX sin horas', `<?xml version="1.0"?><gpx><trk><trkseg>${'<trkpt lat="1" lon="1"/>'.repeat(20)}</trkseg></trk></gpx>`, 'gpx-sin-hora']])('rechaza %s', (_, x, c) => expect(() => lee(new TextEncoder().encode(x))).toThrow(c));
  it('un FIT cortado conserva lo leído', () => { expect(lee(fit.slice(0, fit.length * 0.6)).series.t.length).toBeGreaterThan(50); });
});

describe('cálculos', () => {
  it('normalizada: con cambios de ritmo supera a la media', () => {
    const w = Array.from({ length: 3600 }, (_, i) => (Math.floor(i / 120) % 2 ? 300 : 100)); expect(potenciaNormalizada(w)).toBeGreaterThan(235); expect(potenciaNormalizada(w)).toBeLessThan(253);
    expect(potenciaNormalizada(new Array(500).fill(200))).toBeNaN();
  });
  it('una hora al FTP son 100 de carga', () => expect(carga(250, 250, 3600)).toEqual({ intensidad: 1, carga: 100 }));
  it('mejor minuto', () => { const w = new Array(1000).fill(100); for (let i = 400; i < 460; i++) w[i] = 400; expect(mejoresPotencias(w)[60]).toBe(400); expect(mejoresPotencias(w)[300]).toBe(160); expect(mejoresPotencias(w)[1200]).toBeUndefined(); });
  it('zonas de pulso: el límite pertenece a la zona de arriba', () => expect(tiempoEnZonas([100, 120, 139, 140, 180, 200, NaN], 200, LIMITES_FC)).toEqual([1, 2, 1, 0, 2]));
  it('deriva: pulso que sube con los mismos vatios', () => { const n = 4000, w = new Array(n).fill(200); expect(deriva(w, w.map((_, i) => (i < n / 2 ? 140 : 147)))).toBeCloseTo(4.76, 1); expect(deriva(w.slice(0, 2000), w.slice(0, 2000))).toBeNaN(); });
  it('por segundo: rellena huecos cortos y quita pausas', () => expect(porSegundo([0, 1, 4, 100], [1, 2, 3, 4])).toEqual([1, 2, 2, 2, 3, 4]));
});

describe('la misma salida en varios aparatos', () => {
  const t0 = Date.UTC(2027, 0, 10, 8);
  const garmin = lee(crearFit({ w: () => 200, inicio: t0 })), reloj = lee(crearFit({ fc: (s) => 100 + (s % 50), inicio: t0 + 20000, seg: 3500, marca: 23 }));
  it('la reconoce, y distingue otra del mismo día', () => { expect(mismaSalida(garmin.grabacion, reloj.grabacion)).toBe(true); expect(mismaSalida(garmin.grabacion, { inicio: garmin.grabacion.inicio + 3700, duracion: 3600 })).toBe(false); });
  it('alinea el pulso por la hora real', () => { const s = ponerPulso(garmin.series, garmin.grabacion.inicio, reloj.series, reloj.grabacion.inicio); expect(s.fc[0]).toBeNaN(); expect(s.fc[20]).toBe(100); expect(s.fc[50]).toBe(130); expect(s.w[50]).toBe(200); });
  it('reconoce el mismo puerto en dos salidas', () => { const f = (v: number) => res(lee(crearFit({ vel: v, alt: (m) => 100 + Math.max(0, Math.min(400, (m - 5000) * 0.05)) }))).puertos[0]; const a = f(8), b = f(7); expect(mismoPuerto(a, b)).toBe(true); expect(b.seg).toBeGreaterThan(a.seg); });
});
