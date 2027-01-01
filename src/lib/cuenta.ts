import { desempaquetarRecorrido, empaquetar, ErrorSalida, type Ciclista } from '@tudons/core';
import { borrados, hanLlegado, olvidarBorrados } from './cambios';
import { desdeBase64, enBase64 } from './base64';
import { borrarEvento, guardarEvento, leerEventos, vaciarEventos, type Evento } from './eventos';
import { iguales, unir } from './comentarios';
import type { Nube, Rutas } from './nube';
import { aplicarSalida, borrarSalida, fijarNota, guardarCiclista, leerCiclista, leerOriginal, leerSalidas, vaciarSalidas, type FichaSalida } from './salidas';

/** Cada dato lleva la hora de su último cambio. Si hay dos versiones, gana la más reciente. */
interface Reg { t: number; d?: string; borrado?: true }
interface Remoto { eventos?: Record<string, Reg>; salidas?: Record<string, Reg>; perfil?: Reg }

const DUENO = 'tudons-dueno';
/** De quién son los datos de este dispositivo. */
export const dueno = () => { try { return localStorage.getItem(DUENO); } catch { return null; } };
const ponDueno = (u: string | null) => { try { if (u) localStorage.setItem(DUENO, u); else localStorage.removeItem(DUENO); } catch { /* sin espacio */ } };
export async function vaciarDispositivo() { await vaciarEventos(); await vaciarSalidas(); olvidarBorrados(); ponDueno(null); hanLlegado(); }

/** Una tarea a la vez: la cuenta y Garmin escriben en el mismo almacén. */
let cola: Promise<unknown> = Promise.resolve();
export const enCola = <T,>(f: () => Promise<T>): Promise<T> => { const p = cola.then(f, f); cola = p.catch(() => {}); return p; };

export const sincronizar = (n: Nube, uid: string) => enCola(() => sinc(n, uid));
async function sinc(n: Nube, uid: string) {
  if (dueno() && dueno() !== uid) await vaciarDispositivo(); // eran de otra persona, y ya estaban en su cuenta
  ponDueno(uid);
  const R = (await n.leer<Remoto>(`cuenta/${uid}`)) ?? {}, re = R.eventos ?? {}, rs = R.salidas ?? {}, sube: Rutas = {}, base = `cuenta/${uid}`; let llegan = false;
  const bs = borrados();
  for (const b of bs) { const r = (b.tipo === 'eventos' ? re : rs)[b.id]; if (r && (r.borrado || r.t > b.t)) continue; if (r) { sube[`${base}/${b.tipo}/${b.id}`] = { t: b.t, borrado: true }; (b.tipo === 'eventos' ? re : rs)[b.id] = { t: b.t, borrado: true }; } }

  // Eventos
  const evs = new Map((await leerEventos()).filter((e) => !e.ejemplo).map((e) => [e.id, e]));
  for (const [id, r] of Object.entries(re)) {
    const l = evs.get(id);
    if (r.borrado) { if (l && (l.mod ?? 1) <= r.t) { await borrarEvento(id, true); evs.delete(id); llegan = true; } }
    else if (!l || (l.mod ?? 1) < r.t) { const e = JSON.parse(r.d!), c = unir(e.comentarios, l?.comentarios), mas = !iguales(c, e.comentarios), v = { ...e, ...(c ? { comentarios: c } : {}), recorrido: desempaquetarRecorrido(e.recorrido) } as Evento; await guardarEvento(v, mas ? r.t + 1 : r.t); if (mas) evs.set(id, { ...v, mod: r.t + 1 }); else evs.delete(id); llegan = true; }
    else if (r.d && l.mod !== r.t) { const c = unir(l.comentarios, JSON.parse(r.d).comentarios); if (!iguales(c, l.comentarios)) { const v = { ...l, comentarios: c }; await guardarEvento(v, l.mod ?? 1); evs.set(id, v); llegan = true; } }
  }
  for (const [id, e] of evs) { const m = e.mod ?? 1; if (!re[id] || re[id].t < m) sube[`${base}/eventos/${id}`] = { t: m, d: JSON.stringify({ ...e, mod: undefined, recorrido: empaquetar(e.recorrido) }) }; }

  // Perfil
  const yo = await leerCiclista(), mp = yo.mod ?? (yo.peso ?? yo.fcMax ?? yo.ftp) ? yo.mod ?? 1 : 0;
  if (R.perfil?.d && R.perfil.t > mp) { const p = JSON.parse(R.perfil.d) as Ciclista; await guardarCiclista({ ...(p.pico === undefined && yo.pico ? { pico: yo.pico } : {}), ...(p.tests === undefined && yo.tests ? { tests: yo.tests } : {}), ...(p.come === undefined && yo.come ? { come: yo.come } : {}), ...(p.tension === undefined && yo.tension ? { tension: yo.tension } : {}), ...p }, R.perfil.t); llegan = true; }
  else if (mp && (!R.perfil || R.perfil.t < mp)) sube[`${base}/perfil`] = { t: mp, d: JSON.stringify({ peso: yo.peso, fcMax: yo.fcMax, ftp: yo.ftp, ...(yo.pico !== undefined ? { pico: yo.pico } : {}), ...(yo.tests ? { tests: yo.tests } : {}), ...(yo.come ? { come: yo.come } : {}), ...(yo.tension ? { tension: yo.tension } : {}) }) };
  if (Object.keys(sube).length) await n.poner(sube);
  if (llegan) hanLlegado();

  // Salidas: primero lo que llega, de la más nueva a la más antigua
  const sus: Rutas = {}, orden = Object.entries(rs).map(([id, r]) => ({ id, r, f: r.d ? (JSON.parse(r.d) as FichaSalida) : null })).sort((a, b) => (b.f?.inicio ?? 0) - (a.f?.inicio ?? 0));
  let k = 0, aqui = new Map((await leerSalidas()).map((s) => [s.id, s])); // se relee solo si algo cambia: puede haber cientos
  for (const { id, r, f } of orden) {
    const l = aqui.get(id);
    if (r.borrado) { if (l && (l.mod ?? 1) <= r.t) { await borrarSalida(l, true); aqui.delete(id); hanLlegado(); } continue; }
    if (l && (l.mod ?? 1) >= r.t && f!.grabaciones.every((g) => l.grabaciones.some((x) => x.id === g.id))) continue;
    try {
      const sobra = await aplicarSalida(f!, r.t, async (g) => { const x = g.garmin ? await n.leer<string>(`garminFit/${uid}/${g.garmin}`) : await n.leer<string>(`cuentaArchivos/${uid}/${g.id}`); return x ? desdeBase64(x) : null; });
      if (sobra) { sus[`${base}/salidas/${sobra}`] = { t: Date.now(), borrado: true }; rs[sobra] = { t: Date.now(), borrado: true }; }
      aqui = new Map((await leerSalidas()).map((s) => [s.id, s]));
      if (++k % 10 === 0) hanLlegado();
    } catch (e) { if (!(e instanceof ErrorSalida)) throw e; } // un archivo que falta no frena las demás
  }
  if (k) hanLlegado();
  // Y ahora lo de este dispositivo: antes el archivo y después la ficha, para que nunca quede una ficha sin archivo.
  for (const s of (await leerSalidas()).filter((x) => !x.ejemplo)) {
    const r = rs[s.id], rf = r?.d && !r.borrado ? (JSON.parse(r.d) as FichaSalida) : null; let m = s.mod ?? 1;
    // La nota nunca se pierde: un dispositivo que importa la salida de Garmin después de ponerla en otro la tiene más nueva, pero sin nota.
    if (rf?.nota && !s.nota) { s.nota = rf.nota; await fijarNota(s.id, rf.nota, m); hanLlegado(); }
    else if (rf && s.nota && !rf.nota) { m = Math.max(m, r!.t + 1); await fijarNota(s.id, s.nota, m); }
    // Los comentarios se suman: lo dicho en un aparato no borra lo dicho en otro.
    else if (rf?.nota && s.nota) { const c = unir(s.nota.c, rf.nota.c), aqui2 = !iguales(c, s.nota.c), alli = !iguales(c, rf.nota.c); if (alli) m = Math.max(m, r!.t + 1); if (aqui2 || alli) { s.nota = { ...s.nota, c }; await fijarNota(s.id, s.nota, m); hanLlegado(); } }
    if (r && r.t >= m) continue;
    const hay = new Set<string>(rf?.grabaciones.map((g) => g.id) ?? []);
    for (const g of s.grabaciones) if (!hay.has(g.id) && !g.garmin) { const o = await leerOriginal(g.id); if (o && !(await n.leer<string>(`cuentaArchivos/${uid}/${g.id}`))) await n.poner({ [`cuentaArchivos/${uid}/${g.id}`]: enBase64(o) }); }
    const f: FichaSalida = { id: s.id, inicio: s.inicio, nombre: s.nombre, principal: s.principal, pulso: s.pulso, ...(s.elegida ? { elegida: true } : {}), ...(s.garmin ? { garmin: s.garmin } : {}), ...(s.nota ? { nota: s.nota } : {}), grabaciones: s.grabaciones.map((g) => ({ id: g.id, archivo: g.archivo, importado: g.importado, inicio: g.inicio, duracion: g.duracion, ...(g.garmin ? { garmin: g.garmin } : {}) })) };
    await n.poner({ [`${base}/salidas/${s.id}`]: { t: m, d: JSON.stringify(f) } });
  }
  // Los archivos de lo borrado ya no hacen falta.
  const quita = bs.flatMap((b) => { const d = b.tipo === 'salidas' ? R.salidas?.[b.id]?.d : undefined; return d ? (JSON.parse(d) as FichaSalida).grabaciones.filter((g) => !g.garmin).map((g) => [`cuentaArchivos/${uid}/${g.id}`, null] as const) : []; });
  if (Object.keys(sus).length || quita.length) await n.poner({ ...sus, ...Object.fromEntries(quita) });
  olvidarBorrados(bs.map((b) => b.id));
}
/** Deja de guardar en la cuenta y borra lo que hubiera. Lo del dispositivo se queda. */
export async function retirarDatos(n: Nube, uid: string) { await enCola(async () => { await n.poner({ [`cuenta/${uid}`]: null, [`cuentaArchivos/${uid}`]: null, [`usuarios/${uid}/datos`]: null }); ponDueno(null); }); }
