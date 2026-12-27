import { useSyncExternalStore } from 'react';
export type EstadoCuenta = { paso: 'guardando' | 'listo' | 'mal'; t?: number } | null;
let e: EstadoCuenta = null; const o = new Set<() => void>();
export const ponEstado = (x: EstadoCuenta) => { e = x; o.forEach((f) => f()); };
export const useEstadoCuenta = () => useSyncExternalStore((f) => { o.add(f); return () => o.delete(f); }, () => e);
