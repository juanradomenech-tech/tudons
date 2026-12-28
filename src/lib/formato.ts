import { t } from '../i18n/es';
const nf = (d: number) => new Intl.NumberFormat(t.local, { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' as any });
const n0 = nf(0), n1 = nf(1);
export const km1 = (x: number) => n1.format(x);
export const ent = (x: number) => n0.format(x);
export const pct = (x: number) => `${n1.format(x)}\u00a0%`;
export const duracion = (seg: number) => { const m = Math.max(0, Math.round(seg / 60)), h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`; };
export const horasMin = (seg: number) => { const m = Math.round(seg / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
export const crono = (seg: number) => { const s = Math.round(seg), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
export const diaLocal = (seg: number) => { const d = new Date(seg * 1000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const horaLocal = (seg: number) => new Intl.DateTimeFormat(t.local, { hour: '2-digit', minute: '2-digit' }).format(new Date(seg * 1000));
export const horaZona = (ms: number, zona: string) => new Intl.DateTimeFormat(t.local, { hour: '2-digit', minute: '2-digit', timeZone: zona }).format(new Date(ms));
export const fechaLarga = (iso: string) => { const s = new Intl.DateTimeFormat(t.local, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z')); return s[0].toUpperCase() + s.slice(1); };
export const hoyIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const diasHasta = (iso: string) => Math.round((Date.parse(iso + 'T00:00Z') - Date.parse(hoyIso() + 'T00:00Z')) / 86400000);
export const aNumero = (s: string) => (/^\s*\d+([.,]\d+)?\s*$/.test(s) ? Number(s.trim().replace(',', '.')) : NaN);
export const fechaCorta = (iso: string) => new Intl.DateTimeFormat(t.local, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z'));
/** «27 de enero de 2027», en la hora de quien mira. */
export const diaLargo = (ms: number) => new Intl.DateTimeFormat(t.local, { day: 'numeric', month: 'long', year: 'numeric' }).format(ms);
/** «+5», «−12» o «0». */
export const conSigno = (x: number) => { const n = Math.round(x); return `${n > 0 ? '+' : n < 0 ? '−' : ''}${ent(Math.abs(n))}`; };
