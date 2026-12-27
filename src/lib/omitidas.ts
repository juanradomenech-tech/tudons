/** Actividades de Garmin que el usuario ha borrado aquí: no deben volver solas. Se envían en la siguiente sincronización. */
const K = 'tudons-garmin-omitir';
export const porOmitir = (): string[] => { try { return JSON.parse(localStorage.getItem(K) ?? '[]'); } catch { return []; } };
const pon = (l: string[]) => { try { localStorage.setItem(K, JSON.stringify(l)); } catch { /* sin espacio */ } };
export const omitirGarmin = (ids: string[]) => pon([...new Set([...porOmitir(), ...ids])]);
export const omitidasEnviadas = (ids: string[]) => pon(porOmitir().filter((x) => !ids.includes(x)));
