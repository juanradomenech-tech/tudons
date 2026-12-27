import { describe, expect, it } from 'vitest';
import { buscarPuertos, crearGpx, crearRecorrido, enKm, ErrorGpx, horaDePaso, leerGpx, repartirTiempo, segundosHastaCorte, simular, situar } from '@tudons/core';
import { en, recta } from './generar';

const gpx = (dentro: string) => `<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">${dentro}</gpx>`;

describe('leer GPX', () => {
  it('lee track, nombre y marcas, y une segmentos', () => {
    const g = leerGpx(gpx('<wpt lat="40" lon="-1"><name>Agua &amp; fruta</name></wpt><trk><name>Ruta 1</name><trkseg><trkpt lat="40" lon="-1"><ele>10</ele></trkpt></trkseg><trkseg><trkpt lat="40.01" lon="-1"/></trkseg></trk>'));
    expect(g.nombre).toBe('Ruta 1');
    expect(g.puntos).toEqual([{ lat: 40, lon: -1, ele: 10 }, { lat: 40.01, lon: -1, ele: null }]);
    expect(g.marcas[0].nombre).toBe('Agua & fruta');
  });
  it('admite rutas (rtept) y prefijos', () => {
    expect(leerGpx('<g:gpx xmlns:g="x"><g:rte><g:rtept lat="1" lon="2"/><g:rtept lat="1.1" lon="2"/></g:rte></g:gpx>').puntos).toHaveLength(2);
  });
  it.each([['texto', 'hola'], ['vacío', ''], ['otro XML', '<kml></kml>'], ['XML roto', '<gpx><trk>']])('rechaza %s', (_, x) => {
    expect(() => leerGpx(x)).toThrow(ErrorGpx);
  });
  it('avisa si no hay recorrido o las coordenadas no valen', () => {
    expect(() => leerGpx(gpx('<wpt lat="1" lon="1"/>'))).toThrow('sin-recorrido');
    expect(() => leerGpx(gpx('<trk><trkseg><trkpt lat="99" lon="1"/><trkpt lat="x" lon="1"/></trkseg></trk>'))).toThrow('sin-recorrido');
  });
});

describe('distancia y desnivel', () => {
  it('mide una recta de 10 km', () => expect(crearRecorrido(recta(10000, () => 5)).distanciaKm).toBeCloseTo(10, 1));
  it('no cuenta el ruido como desnivel', () => {
    const r = crearRecorrido(recta(20000, (m) => 100 + Math.sin(m) * 2 + (m > 19000 ? 5 : 0)));
    expect(r.desnivelPos!).toBeLessThan(10);
  });
  it('suma subida y bajada', () => {
    const r = crearRecorrido(recta(10000, (m) => (m < 5000 ? m * 0.06 : 300 - (m - 5000) * 0.06)));
    expect(r.desnivelPos!).toBeGreaterThan(292); expect(r.desnivelPos!).toBeLessThanOrEqual(300);
    expect(r.desnivelNeg!).toBeGreaterThan(292);
  });
  it('funciona sin altitud', () => {
    const r = crearRecorrido(recta(5000, () => null));
    expect(r.ele).toEqual([]); expect(r.desnivelPos).toBeNull(); expect(buscarPuertos(r)).toEqual([]);
    expect(repartirTiempo(r, 1000)(2.5)).toBeCloseTo(500, 0);
  });
});

describe('puertos', () => {
  it('encuentra un puerto con sus datos', () => {
    const r = crearRecorrido(recta(20000, (m) => (m < 5000 ? 200 : m < 11000 ? 200 + (m - 5000) * 0.07 : 620 - (m - 11000) * 0.04)));
    const p = buscarPuertos(r);
    expect(p).toHaveLength(1);
    expect(p[0].iniKm).toBeCloseTo(5, 0); expect(p[0].finKm).toBeCloseTo(11, 0);
    expect(p[0].pendienteMedia).toBeCloseTo(7, 0); expect(p[0].categoria).toBe('2');
  });
  it('un descansillo corto no lo parte; un valle sí', () => {
    const conDescanso = (baja: number, largo: number) => (m: number) => m < 4000 ? m * 0.07 : m < 4000 + largo ? 280 - (m - 4000) * baja : 280 - largo * baja + (m - 4000 - largo) * 0.07;
    expect(buscarPuertos(crearRecorrido(recta(8500, conDescanso(0.01, 500))))).toHaveLength(1);
    expect(buscarPuertos(crearRecorrido(recta(12000, conDescanso(0.06, 4000))))).toHaveLength(2);
  });
  it('ignora el llano y los repechos', () => {
    expect(buscarPuertos(crearRecorrido(recta(30000, (m) => 100 + 12 * Math.sin(m / 800))))).toHaveLength(0);
  });
});

describe('situar en el recorrido', () => {
  const idaVuelta = crearRecorrido([...recta(10000, () => 0), ...recta(10000, () => 0).reverse()]);
  it('distingue la ida de la vuelta', () => {
    const p = en(6000, 0);
    expect(situar(idaVuelta, p.lat, p.lon, { km: 5.9, segundos: 15 }).km).toBeCloseTo(6, 1);
    expect(situar(idaVuelta, p.lat, p.lon, { km: 13.9, segundos: 15 }).km).toBeCloseTo(14, 1);
  });
  it('sin avance previo toma el primer paso', () => { const p = en(6000, 0); expect(situar(idaVuelta, p.lat, p.lon).km).toBeCloseTo(6, 1); });
  it('en un bucle no salta de la salida a la meta', () => {
    const c = crearRecorrido(Array.from({ length: 721 }, (_, i) => en(3000 * Math.sin((i * Math.PI) / 360), 3000 * Math.cos((i * Math.PI) / 360), 0)));
    expect(c.esBucle).toBe(true);
    const p = en(0, 3000);
    expect(situar(c, p.lat, p.lon).km).toBeLessThan(0.1);
    expect(situar(c, p.lat, p.lon, { km: c.distanciaKm - 0.1, segundos: 15 }).km).toBeGreaterThan(c.distanciaKm - 0.1);
  });
  it('avisa si está fuera y no mueve el avance', () => {
    const p = en(6000, 500);
    expect(situar(idaVuelta, p.lat, p.lon, { km: 5.9, segundos: 15 })).toMatchObject({ fuera: true, km: 5.9 });
  });
  it('sigue una salida simulada con ida y vuelta, paradas y corte de señal', () => {
    const s = simular(idaVuelta, 2400, [5, 15]);
    let prev: { km: number; seg: number; kmh?: number } | undefined, max = 0;
    for (const l of s.lecturas) {
      if (s.cortes.some((c) => l.seg >= c.ini && l.seg < c.fin)) continue;
      const a = situar(idaVuelta, l.lat, l.lon, prev && { km: prev.km, segundos: l.seg - prev.seg, kmh: 30 });
      expect(a.fuera).toBe(false);
      if (prev) max = Math.max(max, Math.abs(a.km - prev.km) - ((l.seg - prev.seg) * 45) / 3600);
      prev = { km: a.km, seg: l.seg };
    }
    expect(prev!.km).toBeCloseTo(20, 1); expect(max).toBeLessThan(0.1);
  });
});

describe('tiempos', () => {
  const r = crearRecorrido(recta(20000, (m) => (m < 10000 ? m * 0.06 : 600 - (m - 10000) * 0.06)));
  it('subir cuesta más que bajar y el total cuadra', () => {
    const t = repartirTiempo(r, 3600);
    expect(t(10)).toBeGreaterThan(2400); expect(t(r.distanciaKm)).toBeCloseTo(3600, 5); expect(t(0)).toBe(0);
  });
  it('pasa de medianoche', () => {
    expect(horaDePaso('22:30', 7200)).toEqual({ hora: '00:30', dia: 1 });
    expect(segundosHastaCorte('22:30', { corte: '01:00' })).toBe(9000);
    expect(segundosHastaCorte('08:00', { corte: '12:30' })).toBe(16200);
  });
});

it('exporta un GPX que se vuelve a leer igual', () => {
  const r = crearRecorrido(recta(5000, (m) => m * 0.03));
  const g = leerGpx(crearGpx('Prueba <1> & "2"', r, [{ id: 'a', km: 2, tipo: 'control', nombre: 'Agua & sal' }], (k) => enKm(r, k)));
  expect(g.nombre).toBe('Prueba <1> & "2"'); expect(g.marcas[0].nombre).toBe('Agua & sal');
  expect(crearRecorrido(g.puntos).distanciaKm).toBeCloseTo(r.distanciaKm, 2);
});
