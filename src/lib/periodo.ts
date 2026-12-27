import { t } from '../i18n/es';
import { diaLocal, fechaCorta } from './formato';
/** Periodo elegido en Mis salidas. `ref` es un día cualquiera de la semana, el mes o el año. */
export type Tipo = 'semana' | 'mes' | 'anio' | 'todo' | 'fechas';
export interface Periodo { tipo: Tipo; ref?: string; a?: string; b?: string }
export interface Barra { ini: number; fin: number; corta: string; larga: string; ir?: Periodo }
type Paso = 'dia' | 'semana' | 'mes' | 'anio';
export const TIPOS: Tipo[] = ['semana', 'mes', 'anio', 'todo', 'fechas'];
const dia = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const iso = (d: Date) => diaLocal(d.getTime() / 1000);
/** Comienzo del día, semana (lunes), mes o año. Con fechas de calendario, para que el cambio de hora no lo mueva. */
const suelo = (d: Date, p: Paso) => p === 'anio' ? new Date(d.getFullYear(), 0, 1) : p === 'mes' ? new Date(d.getFullYear(), d.getMonth(), 1) : new Date(d.getFullYear(), d.getMonth(), d.getDate() - (p === 'semana' ? (d.getDay() + 6) % 7 : 0));
const suma = (d: Date, p: Paso, n: number) => p === 'anio' ? new Date(d.getFullYear() + n, 0, 1) : p === 'mes' ? new Date(d.getFullYear(), d.getMonth() + n, 1) : new Date(d.getFullYear(), d.getMonth(), d.getDate() + n * (p === 'semana' ? 7 : 1));
const mesTxt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(t.local, o).format(d).replace('.', '');
const mayus = (s: string) => s[0].toUpperCase() + s.slice(1);

export const valido = (p: Periodo) => p.tipo !== 'fechas' || (!!p.a && !!p.b && p.a <= p.b);
/** Principio y final (sin incluir) en milisegundos. `primera` es la salida más antigua. */
export function rango(p: Periodo, primera: number, hoy = new Date()): [number, number] {
  if (p.tipo === 'todo') return [suelo(new Date(primera), 'dia').getTime(), suma(suelo(hoy, 'dia'), 'dia', 1).getTime()];
  if (p.tipo === 'fechas') return [dia(p.a!).getTime(), suma(dia(p.b!), 'dia', 1).getTime()];
  const a = suelo(p.ref ? dia(p.ref) : hoy, p.tipo); return [a.getTime(), suma(a, p.tipo, 1).getTime()];
}
export function mover(p: Periodo, n: number, hoy = new Date()): Periodo { return p.tipo === 'todo' || p.tipo === 'fechas' ? p : { ...p, ref: iso(suma(suelo(p.ref ? dia(p.ref) : hoy, p.tipo), p.tipo, n)) }; }
export function nombre(p: Periodo, primera: number, hoy = new Date()) {
  const [a, b] = rango(p, primera, hoy), da = new Date(a), fin = suma(new Date(b), 'dia', -1);
  return p.tipo === 'todo' ? t.periodo.todo : p.tipo === 'anio' ? String(da.getFullYear()) : p.tipo === 'mes' ? mayus(mesTxt(da, { month: 'long', year: 'numeric' })) : t.periodo.entre(fechaCorta(iso(da)), fechaCorta(iso(fin)));
}
export function pasoDe(p: Periodo, a: number, b: number): Paso { const d = (b - a) / 864e5; return p.tipo === 'anio' ? 'mes' : d <= 32 ? 'dia' : d <= 190 ? 'semana' : d <= 1100 ? 'mes' : 'anio'; }
export function barras(p: Periodo, primera: number, hoy = new Date()): { paso: Paso; l: Barra[] } {
  const [a, b] = rango(p, primera, hoy), paso = pasoDe(p, a, b), l: Barra[] = [];
  for (let x = suelo(new Date(a), paso); x.getTime() < b; x = suma(x, paso, 1)) {
    const y = suma(x, paso, 1), f = iso(x), n = `${x.getDate()}/${x.getMonth() + 1}`;
    l.push({ ini: Math.max(a, x.getTime()), fin: Math.min(b, y.getTime()), corta: paso === 'anio' ? String(x.getFullYear()) : paso === 'mes' ? mesTxt(x, { month: 'short' }).slice(0, 3) : p.tipo === 'semana' ? mesTxt(x, { weekday: 'short' }) : paso === 'dia' && p.tipo === 'mes' ? String(x.getDate()) : n,
      larga: paso === 'anio' ? String(x.getFullYear()) : paso === 'mes' ? mayus(mesTxt(x, { month: 'long', year: 'numeric' })) : paso === 'semana' ? t.salidas.semanaDe(fechaCorta(f)) : fechaCorta(f), ...(paso === 'dia' ? {} : { ir: { tipo: paso, ref: f } as Periodo }) });
  }
  // Con varios años a la vista, los meses solos confunden: se rotula el año en cada enero.
  if (paso === 'mes' && l.length > 12) l.forEach((x) => { const d = new Date(x.ini); x.corta = d.getMonth() === 0 ? String(d.getFullYear()) : ''; });
  return { paso, l };
}
const CLAVE = 'tudons-periodo';
export const guardado = (): Periodo => { try { const p = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Periodo | null; if (p && TIPOS.includes(p.tipo) && valido(p)) return p.tipo === 'todo' || p.tipo === 'fechas' ? p : { tipo: p.tipo }; } catch { /* sin almacén */ } return { tipo: 'todo' }; };
/** Se recuerda la clase de periodo, no la semana concreta: al volver otro día se ve la actual. */
export const recordar = (p: Periodo) => { try { if (valido(p)) localStorage.setItem(CLAVE, JSON.stringify(p)); } catch { /* sin almacén */ } };
