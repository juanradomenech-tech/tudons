import { ES_APP } from './nativo';
/** Suscripción. El cobro está apagado mientras `ajustes/suscripcion/activa` no sea true en la base de datos. Las reglas aplican el mismo cálculo. */
export const PRODUCTOS = { mensual: 'tudons.mensual', anual: 'tudons.anual' } as const;
export type Plan = keyof typeof PRODUCTOS;
export const DIAS_GRATIS = 30, DIA = 864e5, EULA = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
/** Un día de margen por si el aviso de renovación de Apple llega tarde. */
export const MARGEN = DIA;
export interface Ajustes { activa?: boolean; desde?: number }
export interface Datos { alta?: number; siempre?: boolean; hasta?: number; producto?: string; renueva?: boolean; probar?: boolean; /** Gratis hasta esta fecha, por recomendar. */ extra?: number; /** Días ganados mientras paga: cuentan cuando deje de pagar. */ guardado?: number }
export interface Estado { tipo: 'apagada' | 'siempre' | 'pagada' | 'gratis' | 'fin' | 'sinCuenta'; hasta?: number; dias?: number; renueva?: boolean; plan?: Plan; puede: boolean; guardado?: number; /** La cuenta de Juanra: ve también lo que no se enseña al público. */ siempre?: boolean }
export function estadoDe(a: Ajustes | null, s: Datos | null, conCuenta: boolean, ahora: number): Estado {
  if (!a?.activa && !s?.probar) return { tipo: 'apagada', puede: true, ...(s?.siempre ? { siempre: true } : {}) };
  if (!conCuenta) return { tipo: 'sinCuenta', puede: false };
  if (s?.siempre) return { tipo: 'siempre', puede: true, siempre: true };
  if (s?.hasta && s.hasta + MARGEN > ahora) return { tipo: 'pagada', hasta: s.hasta, renueva: s.renueva !== false, plan: s.producto === PRODUCTOS.anual ? 'anual' : 'mensual', puede: true, ...(s.guardado ? { guardado: s.guardado } : {}) };
  // Quien ya tenía cuenta cuando se encienda el cobro también tiene sus 30 días enteros.
  const fin = Math.max(Math.max(s?.alta ?? ahora, a?.desde ?? 0) + DIAS_GRATIS * DIA, s?.extra ?? 0, s?.guardado && s.hasta ? s.hasta + s.guardado * DIA : 0);
  return fin > ahora ? { tipo: 'gratis', hasta: fin, dias: Math.ceil((fin - ahora) / DIA), puede: true } : { tipo: 'fin', puede: false };
}
/** Identificador que lleva la compra. Igual que en functions/suscripcion.js. */
export async function marcaDe(uid: string) {
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`tudons:${uid}`)))].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
const plugin = () => import('@capgo/native-purchases');
/** Precios tal como los da la App Store. null si no se pueden leer. */
export async function precios(): Promise<Record<Plan, string> | null> {
  if (!ES_APP) return null;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await plugin(), { products } = await NativePurchases.getProducts({ productIdentifiers: Object.values(PRODUCTOS), productType: PURCHASE_TYPE.SUBS });
    const p = (id: string) => products.find((x) => x.identifier === id)?.priceString, mensual = p(PRODUCTOS.mensual), anual = p(PRODUCTOS.anual);
    return mensual && anual ? { mensual, anual } : null;
  } catch { return null; }
}
/** Compra firmada por Apple, o null si la persona la cancela. */
export async function comprar(plan: Plan, uid: string): Promise<string | null> {
  const { NativePurchases, PURCHASE_TYPE } = await plugin();
  try { const t = await NativePurchases.purchaseProduct({ productIdentifier: PRODUCTOS[plan], productType: PURCHASE_TYPE.SUBS, appAccountToken: await marcaDe(uid), quantity: 1 }); if (!t.jwsRepresentation) throw new Error('sin-compra'); return t.jwsRepresentation; }
  catch (e) { if (/cancel/i.test(String((e as Error)?.message))) return null; throw e; }
}
/** Última compra de Tudons en esta cuenta de Apple, o null. */
export async function restaurar(): Promise<string | null> {
  const { NativePurchases, PURCHASE_TYPE } = await plugin(); await NativePurchases.restorePurchases().catch(() => {});
  const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.SUBS }), ids: string[] = Object.values(PRODUCTOS);
  return purchases.filter((p) => ids.includes(p.productIdentifier) && p.jwsRepresentation).sort((a, b) => (b.purchaseDate ?? '').localeCompare(a.purchaseDate ?? ''))[0]?.jwsRepresentation ?? null;
}
export const gestionar = async () => { const { NativePurchases } = await plugin(); await NativePurchases.manageSubscriptions(); };
