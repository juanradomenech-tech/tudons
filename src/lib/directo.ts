import { base } from './nativo';
import { aUtc, desempaquetarRecorrido, empaquetar, type Posicion, type PuntoRecorrido, type Recorrido } from '@tudons/core';
import { t } from '../i18n/es';
import { conTipo, nuevoId, type Evento } from './eventos';
import type { Nube } from './nube';

/** `datos`: cuándo aceptó guardar sus eventos, salidas y perfil en la cuenta. */
export interface Yo { nombre: string; condiciones: number; datos?: number }
export interface EventoNube { dueno: string; ciclista: string; nombre: string; fecha: string; salida: string; zona: string; inicio: number; chatHasta: number; objetivoMin?: number; recorrido: string; puntos: string }
export interface Miembro { nombre: string; papel: 'ciclista' | 'seguidor'; alta: number }
export type TipoMensaje = 'texto' | 'rapido' | 'ayuda' | 'auto';
export interface Mensaje { uid: string; nombre: string; texto: string; tipo: TipoMensaje; t: number; env: number; lat?: number; lon?: number }
export interface EventoVivo extends Omit<EventoNube, 'recorrido' | 'puntos'> { recorrido: Recorrido; puntos: PuntoRecorrido[] }

const DIA = 86_400_000;
const clave = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');
const ficha = (e: Evento, uid: string, yo: Yo): EventoNube => {
  const inicio = aUtc(e.fecha, e.salida, e.zona), dura = (e.objetivoMin ?? Math.ceil((e.recorrido.distanciaKm / 15) * 60)) * 60_000;
  return { dueno: uid, ciclista: yo.nombre, nombre: e.nombre, fecha: e.fecha, salida: e.salida, zona: e.zona, inicio, chatHasta: inicio + dura + DIA, ...(e.objetivoMin ? { objetivoMin: e.objetivoMin } : {}), recorrido: empaquetar(e.recorrido), puntos: JSON.stringify(e.puntos) };
};
export const abrir = (e: EventoNube): EventoVivo => ({ ...e, recorrido: desempaquetarRecorrido(e.recorrido), puntos: conTipo(JSON.parse(e.puntos)) });

export async function publicar(n: Nube, e: Evento, uid: string, yo: Yo): Promise<string> {
  if (e.nube) { await n.poner({ [`eventos/${e.nube}`]: ficha(e, uid, yo) }); return e.nube; }
  const id = nuevoId();
  await n.poner({ [`eventos/${id}`]: ficha(e, uid, yo), [`invitaciones/${id}`]: clave(), [`miembros/${id}/${uid}`]: { nombre: yo.nombre, papel: 'ciclista', alta: n.AHORA }, [`misEventos/${uid}/${id}`]: 'ciclista' });
  return id;
}
export const enlace = (id: string, codigo: string) => `${base()}#/seguir/${id}/${codigo}`;
export const renovarEnlace = (n: Nube, id: string) => n.poner({ [`invitaciones/${id}`]: clave() });
export async function unirse(n: Nube, id: string, codigo: string, uid: string, yo: Yo) {
  // Si ya es miembro (o es el propio ciclista), no hay nada que hacer.
  if (await n.leer(`misEventos/${uid}/${id}`)) { try { if (await n.leer(`miembros/${id}/${uid}`)) return; } catch { /* le quitaron: se intenta de nuevo y decidirán los permisos */ } }
  await n.poner({ [`entradas/${id}/${uid}`]: codigo, [`miembros/${id}/${uid}`]: { nombre: yo.nombre, papel: 'seguidor', alta: n.AHORA }, [`misEventos/${uid}/${id}`]: 'seguidor' });
}
/** Quitar a alguien también le impide volver con el mismo enlace o con otro. */
export const quitar = (n: Nube, id: string, uid: string) => n.poner({ [`miembros/${id}/${uid}`]: null, [`vetados/${id}/${uid}`]: true });
export const dejar = (n: Nube, id: string, uid: string) => n.poner({ [`miembros/${id}/${uid}`]: null, [`misEventos/${uid}/${id}`]: null });
export const borrarDirecto = (n: Nube, id: string, uid: string) => n.poner({ ...Object.fromEntries(['eventos', 'invitaciones', 'entradas', 'vetados', 'miembros', 'directo', 'chat', 'denuncias'].map((k) => [`${k}/${id}`, null])), [`misEventos/${uid}/${id}`]: null });
export const emitir = (n: Nube, id: string, p: Posicion) => n.poner({ [`directo/${id}`]: p });

/** Mensajes escritos sin cobertura: se guardan y se reenvían con el mismo identificador, para que no lleguen dos veces. */
const PEND = 'tudons-pendientes';
export interface Pendiente extends Omit<Mensaje, 'env'> { ev: string; id: string }
export const pendientes = (): Pendiente[] => { try { return JSON.parse(localStorage.getItem(PEND) ?? '[]'); } catch { return []; } };
const ponPend = (p: Pendiente[]) => { try { localStorage.setItem(PEND, JSON.stringify(p)); } catch { /* sin espacio: queda solo en memoria */ } window.dispatchEvent(new Event(PEND)); };
export const oirPendientes = (f: () => void) => { window.addEventListener(PEND, f); return () => window.removeEventListener(PEND, f); };
async function enviar(n: Nube, p: Pendiente) {
  const { ev, id, ...m } = p;
  try { await n.poner({ [`chat/${ev}/${id}`]: { ...m, env: n.AHORA } }); }
  catch (e) { // Si ya había llegado, el servidor lo rechaza por repetido: comprobarlo antes de darlo por perdido.
    const ya = await n.leer(`chat/${ev}/${id}`).catch(() => null); if (!ya) { ponPend(pendientes().filter((x) => x.id !== id)); throw e; } }
  ponPend(pendientes().filter((x) => x.id !== id));
}
export function escribir(n: Nube, ev: string, uid: string, yo: Yo, texto: string, tipo: TipoMensaje = 'texto', donde?: { lat: number; lon: number }) {
  const ahora = Date.now() + n.desfase(), p: Pendiente = { ev, id: `${ahora.toString(36).padStart(9, '0')}-${nuevoId().slice(0, 8)}`, uid, nombre: yo.nombre, texto: texto.trim().slice(0, 500), tipo, t: ahora, ...(donde ? { lat: donde.lat, lon: donde.lon } : {}) };
  ponPend([...pendientes(), p]); return enviar(n, p);
}
export const reenviar = (n: Nube, uid: string) => pendientes().filter((p) => p.uid === uid).forEach((p) => enviar(n, p).catch(() => {}));
export const borrarMensaje = (n: Nube, ev: string, id: string) => n.poner({ [`chat/${ev}/${id}`]: null });
export const denunciar = (n: Nube, ev: string, id: string, m: Mensaje, uid: string) => n.poner({ [`denuncias/${ev}/${id}/${uid}`]: { texto: m.texto, autor: m.uid, env: n.AHORA } });

/** Borra todo lo de una persona: sus eventos, sus mensajes, su nombre y su acceso. */
export async function borrarCuenta(n: Nube, uid: string) {
  if (await n.leer(`whoop/${uid}/estado`)) await n.llamar('whoop', { accion: 'desconectar' }).catch(() => {}); // si falla, lo retira el servicio en una hora
  const mios = (await n.leer<Record<string, string>>(`misEventos/${uid}`)) ?? {};
  for (const [id, papel] of Object.entries(mios)) {
    if (papel === 'ciclista') { await borrarDirecto(n, id, uid); continue; }
    try { const c = (await n.leer<Record<string, Mensaje>>(`chat/${id}`)) ?? {}; const b = Object.entries(c).filter(([, m]) => m.uid === uid).map(([k]) => [`chat/${id}/${k}`, null]); if (b.length) await n.poner(Object.fromEntries(b)); } catch { /* ya no es miembro */ }
    await n.poner({ [`entradas/${id}/${uid}`]: null }); await dejar(n, id, uid);
  }
  await n.poner({ [`usuarios/${uid}`]: null, [`bloqueados/${uid}`]: null, [`misEventos/${uid}`]: null, [`garmin/${uid}`]: null, [`whoop/${uid}`]: null, [`healthspan/${uid}`]: null, [`garminFit/${uid}`]: null, [`garminOmitidas/${uid}`]: null, [`cuenta/${uid}`]: null, [`cuentaArchivos/${uid}`]: null });
  await n.poner({ [`suscripciones/${uid}`]: null }).catch(() => {}); await n.poner({ [`amigos/${uid}`]: null }).catch(() => {});
  ponPend([]); await n.borrarAcceso();
}
export const textoError = (e: unknown) => t.nube.e[(e as { codigo?: keyof typeof t.nube.e })?.codigo ?? 'otro'] ?? t.nube.e.otro;
