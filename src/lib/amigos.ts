import { useEffect, useState } from 'react';
import { useSesion } from './sesion';
/** Recomendar Tudons. Las cuentas las lleva el servidor (functions/amigos.js); aquí solo se guarda el código con el que se ha llegado. */
export interface Premio { t: number; nombre: string; dias: number }
export interface Amigos { codigo?: string; invitado?: { por: string; hecho?: boolean }; premios?: Record<string, Premio> }
export type ErrorAmigo = 'codigo' | 'propio' | 'viejo' | 'ya' | 'espera' | 'apagado' | 'otro';
export const WEB = 'https://tudons.juanradomenech.com/', enlaceAmigo = (c: string) => `${WEB}#/amigo/${c}`;
export const limpiaCodigo = (x: string) => x.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6), codigoBien = (x: string) => /^[A-HJKMNP-Z2-9]{6}$/.test(x);
const K = 'tudons-amigo', V = 'tudons-amigos-visto', leer = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, pon = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* sin almacén */ } };
export const codigoPendiente = () => { const c = leer(K) ?? ''; return codigoBien(c) ? c : ''; }, ponPendiente = (c: string | null) => pon(K, c);
export const visto = () => Number(leer(V)) || 0, ponVisto = (t: number) => pon(V, String(t));
/** Lo que no va a cambiar aunque se vuelva a intentar. */
export const DEFINITIVO: ErrorAmigo[] = ['codigo', 'propio', 'viejo', 'ya'];
export const premiosDe = (a: Amigos | null) => Object.values(a?.premios ?? {}).sort((x, y) => y.t - x.t);
export const ganados = (a: Amigos | null, ahora: number) => premiosDe(a).filter((p) => p.dias > 0 && ahora - p.t < 365 * 864e5).length;
/** null mientras esté apagado, sin cuenta o sin conexión. */
export function useAmigos(): Amigos | null {
  const { n, uid, yo } = useSesion(), hay = !!yo, [act, setAct] = useState(false), [a, setA] = useState<{ uid: string; a: Amigos } | null>(null);
  useEffect(() => n?.oir<boolean>('ajustes/amigos', (v) => setAct(v === true), () => setAct(false)), [n]);
  useEffect(() => { setA(null); if (n && uid && hay && act) return n.oir<Amigos>(`amigos/${uid}`, (v) => setA({ uid, a: v ?? {} }), () => setA(null)); }, [n, uid, hay, act]);
  return a?.uid === uid ? a?.a ?? null : null;
}
