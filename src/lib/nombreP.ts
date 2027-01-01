import { t } from '../i18n/es';
import type { Periodo } from './informe';
/** «2026», «Primer trimestre de 2027» o «Enero de 2027». */
export function nombreP(p: Pick<Periodo, 'id' | 'tipo' | 'a'>, corto = false): string {
  const y = p.a.slice(0, 4); if (p.tipo === 'anio') return y; if (p.tipo === 'trimestre') { const q = t.informe.tri[Number(p.id.slice(-1)) - 1]; return corto ? q : t.informe.triDe(q, y); }
  const m = new Intl.DateTimeFormat(t.local, { month: 'long', timeZone: 'UTC' }).format(new Date(`${p.a}T12:00Z`)), M = m[0].toUpperCase() + m.slice(1); return corto ? M : t.informe.triDe(M, y);
}
