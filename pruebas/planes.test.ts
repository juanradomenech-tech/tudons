import { describe, expect, it } from 'vitest';
import { diasDe, entiende, estima, simula, suRitmo, type Base, type Idea } from '../src/lib/planes';
import { responde, saluda, type Datos } from '../src/lib/consulta';
import type { Salida } from '../src/lib/salidas';
import type { Evento } from '../src/lib/eventos';
// Viernes
const HOY = '2027-01-01', D = 864e5, ahora = Date.parse(`${HOY}T10:00Z`);
const e = (f: string, antes: Idea[] = []) => entiende(f, HOY, antes).map((x) => [x.dia.slice(5), x.descanso ? 'descanso' : x.duerme !== undefined ? `duerme ${x.duerme}` : [x.deporte === 'bici' ? '' : x.deporte, x.km && `${x.km}km`, x.m && `${x.m}m`, x.min && `${x.min}min`, x.ritmo === 'normal' ? '' : x.ritmo].filter(Boolean).join(' ')].join(' ').trim());
describe('entiende un plan en español', () => {
  it.each([
    ['Mañana 70 km con 1.200 m y el domingo descanso', ['01-02 70km 1200m', '01-03 descanso']],
    ['mañana voy a hacer 70km y 1200m de desnivel', ['01-02 70km 1200m']],
    ['70 km mañana y 40 el domingo', ['01-02 70km', '01-03 40km']],
    ['Hoy dos horas y media suave', ['01-01 150min suave']],
    ['El sábado salgo 3 h fuerte, el domingo hora y media tranquilo y el lunes paro', ['01-02 180min fuerte', '01-03 90min suave', '01-04 descanso']],
    ['¿Puedo hacer 120 km?', ['01-01 120km']],
    ['¿Qué tal si el martes hago series de 1:30 h?', ['01-05 90min fuerte']],
    ['el fin de semana 80 km cada día', ['01-02 80km', '01-03 80km']],
    ['de lunes a miércoles 50 km', ['01-04 50km', '01-05 50km', '01-06 50km']],
    ['los próximos 3 días 1 hora de rodillo', ['01-02 60min', '01-03 60min', '01-04 60min']],
    ['mañana por la mañana 2h 15min', ['01-02 135min']],
    ['el 5 de enero 90,5 km', ['01-05 90.5km']],
    ['el día 10 salgo con la grupeta', ['01-10']],
    ['esta tarde gimnasio una hora y mañana 60 km', ['01-01 fuerza 60min', '01-02 60km']],
    ['hoy andar 10 km', ['01-01 andar 10km']],
    ['Esta noche voy a dormir 5 horas y mañana 100 km', ['01-02 duerme 5', '01-02 100km']],
    ['mañana no salgo', ['01-02 descanso']],
    ['mañana no haré nada', ['01-02 descanso']],
    ['Mañana y el domingo 50 km', ['01-02 50km', '01-03 50km']],
    ['mañana salgo a las 9:30, 60 km', ['01-02 60km']],
  ])('%s', (f, x) => expect(e(f)).toEqual(x));
  it.each(['¿Cómo estoy hoy?', '¿Qué hago mañana?', '¿Qué me toca el domingo?', '¿Cuál fue mi salida más larga de diciembre?', 'ayer hice 70 km', '¿Cuántos km hice en 2026?', '¿Por qué estoy cansado hoy?', '¿Cómo llego a la Millars?', 'hola', '¿Qué me toca hacer mañana?', '¿Cuál fue mi última salida?', '¿Cómo llego a la marcha del domingo?', '¿He dormido poco hoy?', '¿Cuánto duermo de media?', '¿Qué me recomiendas hacer el domingo?'])('no inventa un plan: %s', (f) => expect(e(f)).toEqual([]));
  it('sigue la conversación', () => { const a = entiende('mañana 100 km con 1500 m', HOY); expect(e('¿y si lo hago el domingo?', a)).toEqual(['01-03 100km 1500m']); expect(e('¿Y si lo hago suave?', a)).toEqual(['01-02 100km 1500m suave']); expect(e('mejor 60 km', a)).toEqual(['01-02 60km']); });
  it('el mismo día de la semana es el que viene', () => expect(diasDe('el viernes', HOY).dias).toEqual(['2027-01-08']));
});
const sal = (k: number, h = 2, km = 50, m = 800): Salida => ({ id: `s${k}`, nombre: `Salida ${k}`, inicio: (ahora - k * D) / 1000, trazo: null, resumen: { distanciaKm: km, desnivel: m, marcha: h * 3600, velMedia: km / h, mejores: {}, puertos: [] } }) as unknown as Salida;
const ks = Array.from({ length: 120 }, (_, k) => k + 1).filter((k) => k % 2 === 0), ss = ks.map((k) => (k % 4 ? sal(k, 2, 50, 800) : sal(k, 3, 80, 1000)));
const base: Base = { ss, cs: ss.map((s) => ({ t: s.inicio * 1000, v: (s.resumen.marcha / 3600) * 50, estimada: false })), evs: [], nivel: 'normal', hoy: HOY, ahora };
const sim = (f: string, b: Partial<Base> = {}) => simula(entiende(f, HOY), { ...base, ...b })!, ev = (fecha: string) => ({ id: 'e1', nombre: 'Gran Fondo Inventada', fecha, salida: '09:00', objetivoMin: 240, recorrido: { distanciaKm: 90, desnivelPos: 1500, ele: [], km: [], lat: [], lon: [] }, puntos: [] }) as unknown as Evento;
describe('simula cómo quedaría', () => {
  it('«no haré mucho» es salir, pero corto', () => { for (const x of ['Mañana no haré mucho, por el viento', 'mañana haré poco', 'mañana una salida corta', 'mañana no voy a hacer muchos km']) { const i = entiende(x, HOY)[0]; expect(i, x).toMatchObject({ dia: '2027-01-02', poco: true }); expect(i.descanso, x).toBeUndefined(); } const s = sim('Mañana no haré mucho, por el viento').dias.find((x) => x.dia === '2027-01-02')!, t = sim('mañana salgo un rato largo con la grupeta').dias; expect(s.v).not.toBe('descanso'); expect(s.hace[0].min).toBeGreaterThan(30); expect(s.hace[0].min).toBeLessThan(100); expect(entiende('mañana salgo un rato largo', HOY).every((x) => !x.poco)).toBe(true); expect(t.length).toBeGreaterThan(0); expect(sim('mañana no haré mucho', { evs: [ev('2027-01-02')] }).dias.find((x) => x.dia === '2027-01-02')!.hace[0].evento).toBeUndefined(); });
  it('aprende su ritmo de sus salidas', () => { const r = suRitmo(ss, ahora); expect(50 * r.km + 800 * r.m).toBeCloseTo(2, 1); expect(80 * r.km + 1000 * r.m).toBeCloseTo(3, 1); expect(estima(entiende('mañana 80 km con 1000 m', HOY)[0], base, 50, 100).min).toBe(180); });
  it('un día normal encaja; cansa más uno fuerte', () => { const a = sim('mañana 50 km con 800 m'); expect(a.dias).toHaveLength(2); expect(a.dias[0].v).toBe('descanso'); expect(a.dias[1].v).toBe('adelante'); expect(sim('mañana 50 km con 800 m fuerte').dias[1].manana).toBeLessThan(a.dias[1].manana); });
  it('con el cuerpo pidiendo calma, hoy se baja o se cambia', () => { expect(sim('hoy 2 horas', { nivel: 'calma' }).dias[0]).toMatchObject({ v: 'suave', motivos: ['cuerpo'] }); const x = sim('hoy 3 horas', { nivel: 'afloja' }).dias[0]; expect(x.v).toBe('cambia'); expect(x.mejor! > HOY).toBe(true); });
  it('mucho más de lo reciente avisa', () => expect(sim('mañana 200 km').dias[1].motivos).toContain('grande'));
  it('siete días seguidos piden descanso', () => { const x = sim('los próximos 8 días 2 horas'); expect(x.dias.at(-1)!.motivos).toContain('racha'); expect(x.dias[1].motivos).not.toContain('racha'); expect(x.vuelve).not.toBeNull(); });
  it('la víspera de un evento, suave; el evento cuenta aunque no se nombre', () => { const x = sim('mañana 80 km y el domingo mi evento', { evs: [ev('2027-01-03')] }); expect(x.dias[1]).toMatchObject({ v: 'cambia' }); expect(x.dias[1].motivos).toContain('evento'); expect(x.dias[2]).toMatchObject({ v: 'evento' }); expect(x.dias[2].hace[0].min).toBe(240); });
  it('dormir poco baja el siguiente día', () => expect([sim('he dormido 5 horas y hoy salgo 2 horas').dias[0].motivos, sim('hoy duermo 5 horas y mañana 2 horas').dias[1].motivos]).toEqual([['sueno'], ['sueno']]));
});
it('solo dormir también se simula', () => expect(e('esta noche duermo poco')).toEqual(['01-02 duerme 5']));
describe('responde', () => {
  const d: Datos = { ...base, senales: [{ mal: true, x: 'Duermes poco.' }], idx: [{ dia: HOY, v: 50, partes: { carga: { v: 40, datos: [] }, sueno: { v: 75, datos: [] } }, avisos: [], rodado: false }], toca: null, plan: null, evs: [ev('2027-01-10')] }, r = (f: string) => responde(f, d), tx = (f: string) => r(f).parrafos.join(' ');
  it('estado', () => { expect(r('¿Cómo estoy hoy?').tema).toBe('estado'); expect(tx('¿Cómo estoy hoy?')).toMatch(/es 50.*carga \(40\).*sueño \(75\)/); });
  it('plan', () => { expect(r('Mañana 50 km y el domingo descanso').tema).toBe('plan'); expect(tx('Mañana 50 km y el domingo descanso')).toMatch(/Tu plan encaja.*Mañana: adelante/); });
  it('evento, por su nombre o el próximo', () => { expect(r('¿Cómo llego a la Inventada?').tema).toBe('evento'); expect(tx('¿Cómo llego a mi próximo evento?')).toMatch(/dentro de 9 días.*frescura/); });
  it('salidas', () => { expect(r('¿Cuál fue mi salida más larga de diciembre?')).toMatchObject({ tema: 'salidas', salida: { nombre: expect.any(String) } }); expect(tx('¿Cuál fue mi salida más larga de diciembre?')).toMatch(/La más larga: .*80,0 km.*En diciembre/); expect(tx('¿Cuántos km hice en 2026?')).toMatch(/En 2026: 60 salidas/); expect(tx('¿Cuál fue mi última salida?')).toMatch(/Salida 2,/); });
  it('qué me toca, sin plan, lo dice', () => expect(tx('¿Qué me toca mañana?')).toMatch(/No tienes un pico/));
  it('empieza con lo que hoy se sale de lo suyo y una pregunta', () => {
    const m = (k: string, v: number, suele: number) => ({ k, v, suele }) as never, con = (datos: never[]) => saluda({ ...d, evs: [], idx: [{ ...d.idx[0], partes: { corazon: { v: 40, datos } } }] }), x = con([m('dur', 460, 420), m('rep', 54, 50), m('piel', 34.6, 34)]);
    expect(x.parrafos.join(' ')).toMatch(/Hoy has dormido más de lo que sueles \(7:40 h\), pero tu pulso en reposo está más alto de lo tuyo \(54 lpm, sueles 50 lpm\) y tu piel está más caliente.*es 50.*¿Te encuentras bien\?/); expect(x.espera).toBe('bien'); expect(con([m('dur', 421, 420)]).parrafos.join(' ')).toMatch(/todo está en lo tuyo.*¿Qué tienes pensado hacer\?/);
    const e1 = saluda({ ...d, evs: [ev('2027-01-02')] }); expect(e1.parrafos[1]).toMatch(/^Mañana tienes Gran Fondo Inventada/); const con2 = { ...d, evs: [ev('2027-01-02')] }; expect(responde('sí', con2, [], undefined, 'evento').tema).toBe('evento');
    expect(responde('no mucho, estoy cansado', d, [], undefined, 'bien').tema).toBe('malito'); expect(responde('todo bien', d, [], undefined, 'bien').tema).toBe('toca'); expect(responde('¿por qué estoy cansado?', d, [], undefined, 'bien').tema).toBe('estado'); expect(responde('mañana 50 km', d, [], undefined, 'bien').tema).toBe('plan');
  });
  it('con síntomas no aconseja entrenar y la IA no recibe nada', () => { for (const f of ['me duele el pecho, tengo dolor en el pecho', 'ayer me desmayé y mañana 50 km']) expect(r(f)).toMatchObject({ tema: 'alarma', contexto: '' }); expect(r('tengo fiebre, ¿salgo?').tema).toBe('malito'); });
  it('no cuenta la receta', () => { expect(r('¿Cómo se calcula el índice?').tema).toBe('secreto'); expect(r('¿Cómo estoy?').contexto).not.toMatch(/peso|s\d+\b/i); });
  it('la ficha cabe en la IA del iPhone', () => expect(r('¿Cuál fue la más dura de 2026?').contexto.length).toBeLessThan(5000));
});
import { encargo, inventadas, valida } from '../src/lib/ia';
describe('la IA del iPhone', () => {
  it('detecta cifras que no están en los datos', () => { const f = 'Índice 50. 70,3 km y 1.200 m, 3:05 h. Frescura −12.'; expect(inventadas('Tu índice es 50; son 1200 m, 70 km y 3:05 h. En 2 días, mejor.', f)).toEqual([]); expect(inventadas('Tu índice es 64 y harás 4:30 h.', f)).toEqual(['64', '4:30']); });
  it('comprueba lo que lee', () => { expect(valida([{ dia: '2027-01-02', deporte: 'moto', km: 60, m: 0, min: 0, ritmo: 'x', descanso: false }, { dia: '2026-12-30', deporte: 'bici', km: 1, m: 0, min: 0, ritmo: 'normal', descanso: false }, { dia: 'mañana', deporte: 'bici', km: 1, m: 0, min: 0, ritmo: 'normal', descanso: false }], HOY)).toEqual([{ dia: '2027-01-02', deporte: 'bici', ritmo: 'normal', km: 60, m: undefined, min: undefined }]); });
  it('el encargo cabe siempre', () => { const r = { tema: 'estado', parrafos: ['x'.repeat(5000)], plan: [], sim: null, contexto: 'y'.repeat(9000) } as never, e = encargo('z'.repeat(900), r, Array(5).fill({ q: 'a'.repeat(900), r: 'b'.repeat(900) })); expect(e.instrucciones.length + e.pregunta.length).toBeLessThan(9500); });
});

import { pegas, suHora, tiempoDe, type Clima } from '../src/lib/clima';
import type { Hora } from '../src/lib/meteo';
import { enCifras } from '../src/lib/planes';
const prev = (f: (h: number, dia: number) => Partial<Hora> = () => ({})): Hora[] => Array.from({ length: 9 * 24 }, (_, i) => ({ t: Date.parse(`${HOY}T00:00`) + i * 36e5, temp: 12, viento: 10, de: 0, cielo: 'sol' as const, mm: 0, ...f(i % 24, Math.floor(i / 24)) }));
describe('mover eventos y contar con el tiempo', () => {
  const e1 = ev('2027-01-02'), cl = (l: Hora[]): Clima => ({ casa: l, lugar: { lat: 38.7, lon: -0.5, ele: null }, evs: { e1: l } }), viento = prev((_, k) => (k === 1 || k === 2 ? { viento: 48 } : {})), d: Datos = { ...base, senales: [], idx: [], toca: null, plan: null, evs: [e1], clima: cl(viento) }, r = (f: string, x: Partial<Datos> = {}, esp?: 'mover') => responde(f, { ...d, ...x }, [], undefined, esp);
  it('los números dictados', () => expect(enCifras('para el dia seis, el seis de enero a las diez y media')).toBe('para el dia 6, el 6 de enero a las 10:30'));
  it.each(['El evento de mañana aplazado para el día seis a causa del viento.', 'cambia al 6 de enero el evento de mañana a causa del viento', 'Mueve la Inventada al miércoles', 'pasa el evento al 6', 'aplázalo al día 6', 'Quiero cambiar la fecha del evento de mañana al 6 de enero'])('propone moverlo, sin hacerlo: %s', (f) => { const x = r(f); expect(x.tema).toBe('mover'); expect(x.accion).toMatchObject({ id: 'e1', nombre: 'Gran Fondo Inventada', fecha: '2027-01-06', salida: '09:00', pico: false }); expect(x.parrafos[0]).toMatch(/del sábado, 2 de enero al miércoles, 6 de enero\?/); expect(x.parrafos[1]).toMatch(/viento de hasta 10 km\/h.*Buen tiempo/); });
  it('cambia la hora, y el pico si va con él', () => { expect(r('cambia el evento a las 10:30').accion).toMatchObject({ fecha: '2027-01-02', salida: '10:30' }); expect(r('mueve el evento al domingo', { pico: 'e1' }).accion!.pico).toBe(true); });
  it('sin día, propone el primero sin viento', () => { expect(r('sí', {}, 'mover').accion!.fecha).toBe('2027-01-04'); expect(r('aplaza el evento').accion!.fecha).toBe('2027-01-04'); expect(r('aplaza el evento', { clima: null })).toMatchObject({ espera: 'mover', parrafos: [expect.stringMatching(/A qué día/)] }); expect(r('al 6', { clima: null }, 'mover').accion!.fecha).toBe('2027-01-06'); });
  it('no borra ni confunde otras preguntas', () => { expect(r('borra el evento de mañana')).toMatchObject({ tema: 'mover', evento: { id: 'e1' } }); expect(r('borra el evento de mañana').accion).toBeUndefined(); for (const f of ['¿Cómo llego a mi próximo evento?', 'mañana 50 km', '¿Cómo estoy?', '¿Qué pasa con mi evento?']) expect(r(f).tema).not.toBe('mover'); });
  it('avisa del viento en el saludo y en el evento', () => { const s = saluda(d); expect(s.parrafos[1]).toMatch(/Mañana tienes Gran Fondo Inventada\. El tiempo no acompaña: viento de hasta 48 km\/h\. ¿Lo movemos/); expect(s.espera).toBe('mover'); expect(r('¿Cómo llego a mi evento?').parrafos.join(' ')).toMatch(/rachas pueden ser peligrosas/); });
  it('un plan con mal tiempo se cambia al primer día bueno', () => { const x = r('mañana 50 km', { evs: [] }).sim!.dias[1]; expect(x.v).toBe('cambia'); expect(x.motivos).toContain('tiempo'); expect(x.mejor).toBe('2027-01-04'); const y = r('mañana 50 km', { evs: [], clima: cl(prev()) }); expect(y.sim!.dias[1].v).toBe('adelante'); expect(y.parrafos[0]).toMatch(/Buen tiempo para salir/); expect(r('mañana gimnasio', { evs: [] }).sim!.dias[1].tiempo).toBeUndefined(); });
  it('preguntas sobre el tiempo', () => { expect(r('¿Mejor día?').parrafos[0]).toMatch(/los mejores días/); expect(r('¿Mi salida más dura?').tema).toBe('salidas'); expect(r('Mañana 70 km').tema).toBe('plan'); expect(r('¿Cómo llego a mi evento?').tema).toBe('evento'); expect(r('¿Hará viento mañana?').parrafos[0]).toMatch(/^Mañana: De .*48 km\/h/); expect(r('¿Qué día es mejor para salir esta semana?').parrafos[0]).toMatch(/los mejores días para salir son/); expect(r('¿Qué tiempo hará el domingo?', { clima: null }).parrafos[0]).toMatch(/No he podido/); expect(r('¿Cuánto tiempo estuve en bici en diciembre?').tema).toBe('salidas'); });
  it('límites y mejor hora', () => { const h = (x: Partial<Hora>) => pegas([{ ...prev()[0], ...x }]); expect(h({ viento: 39 })).toEqual([{ k: 'viento', malo: false }]); expect(h({ viento: 41 })[0].malo).toBe(true); expect(h({ temp: 1, mm: 0.5 })[0]).toEqual({ k: 'hielo', malo: true }); expect(h({})).toEqual([]);
    const x = tiempoDe(prev((k) => (k < 12 ? { mm: 1, cielo: 'lluvia' } : {})), '2027-01-02', Date.parse('2027-01-02T09:00'), 120, { lat: 38.7, lon: -0.5, ele: null }, ahora)!; expect(new Date(x.mejorHora!).getHours()).toBeGreaterThanOrEqual(12); expect(suHora(ss, '2027-01-04') % 15).toBe(0); });
});
