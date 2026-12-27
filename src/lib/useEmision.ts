import { useEffect, useRef, useState } from 'react';
import { crearSeguidor, enKm, simular, type Posicion } from '@tudons/core';
import { t } from '../i18n/es';
import { emitir, escribir, type EventoVivo, type Yo } from './directo';
import { ES_APP } from './nativo';
import type { Nube } from './nube';

export type Modo = 'gps' | 'sim';
const CADA_MS = 10_000;
/** Publica la posición del ciclista: la del GPS o, para probar, una inventada. */
export function useEmision(n: Nube, id: string, ev: EventoVivo, uid: string, yo: Yo, previa: Posicion | null) {
  const [modo, setModo] = useState<Modo | null>(null), [aviso, setAviso] = useState<keyof typeof t.directo.gps | null>(null), ult = useRef<Posicion | null>(null), datos = useRef({ ev, yo, previa }); datos.current = { ev, yo, previa };
  useEffect(() => {
    if (!modo) return;
    const { ev, yo, previa } = datos.current, r = ev.recorrido, ahora = () => Date.now() + n.desfase();
    // Si la página se recargó a mitad, se sigue donde estaba.
    const cont = modo === 'gps' && previa && (previa.estado === 'marcha' || previa.estado === 'parado') && ahora() - previa.t < 6 * 3600_000 ? previa : null;
    const sigue = crearSeguidor(r, cont), dichos = new Set(ev.puntos.filter((p) => cont && p.km <= cont.km).map((p) => p.id)); let env = 0, vivo = true;
    const auto = (x: string) => escribir(n, id, uid, yo, x, 'auto').catch(() => {});
    const publica = (p: Posicion) => {
      const nuevo = ult.current?.estado !== p.estado; ult.current = p;
      if (!nuevo && Date.now() - env < (modo === 'sim' ? 0 : CADA_MS)) return; env = Date.now(); emitir(n, id, p).catch(() => {});
      for (const q of ev.puntos) if (!dichos.has(q.id) && q.tipo !== 'otro' && p.km >= q.km) { dichos.add(q.id); auto(t.directo.auto.punto(q.nombre)); }
      if (p.estado === 'meta') { auto(t.directo.auto.meta); vivo = false; setModo(null); }
    };
    if (!cont) { ult.current = null; auto(modo === 'sim' ? t.directo.auto.prueba : t.directo.auto.salida); }
    if (modo === 'sim') {
      const s = simular(r, ev.objetivoMin ? ev.objetivoMin * 60 : (r.distanciaKm / 23) * 3600, ev.puntos.filter((p) => p.tipo === 'avituallamiento').map((p) => p.km)); let i = 0;
      const h = setInterval(() => { if (!vivo) return; const rapido = import.meta.env.VITE_NUBE === 'local' || import.meta.env.VITE_EMULADOR ? 120 : 12; let p: Posicion | null = null; for (let k = 0; k < rapido && i < s.lecturas.length; k++) { const l = s.lecturas[i++]; p = sigue(l.lat, l.lon, l.seg * 1000 + 1) ?? p; if (p?.estado === 'meta') break; } if (!p) return;
        // Se publica como si hubiera salido hace el tiempo simulado, para que las horas previstas tengan sentido.
        const a = ahora(); publica({ ...p, t: a, ini: a - p.t }); }, 2000);
      return () => { vivo = false; clearInterval(h); };
    }
    const lee = (lat: number, lon: number, precision: number, t: number) => { if (!vivo || precision > 100) return; setAviso(null); const p = sigue(lat, lon, t + n.desfase()); if (p) publica(p); };
    if (ES_APP) { // con la pantalla apagada
      const bajas: Promise<{ remove(): Promise<void> }>[] = []; let gps: typeof import('@tudons/gps').Gps | null = null;
      import('@tudons/gps').then(async ({ Gps }) => { gps = Gps; if (!vivo) return; bajas.push(Gps.addListener('posicion', (l) => lee(l.lat, l.lon, l.precision, l.t)), Gps.addListener('fallo', (f) => { setAviso(f.codigo === 'DENEGADO' ? 'denegado' : 'falla'); if (f.codigo === 'DENEGADO') setModo(null); })); await Promise.all(bajas); await Gps.empezar(); if (!vivo) await Gps.parar(); }).catch(() => { setAviso('denegado'); setModo(null); });
      return () => { vivo = false; bajas.forEach((b) => b.then((x) => x.remove(), () => {})); gps?.parar().catch(() => {}); };
    }
    if (!navigator.geolocation) { setAviso('no'); setModo(null); return; }
    let bloqueo: { release(): Promise<void> } | null = null; const pantalla = () => { if (document.visibilityState === 'visible') (navigator as any).wakeLock?.request('screen').then((b: typeof bloqueo) => { if (vivo) bloqueo = b; else b?.release(); }, () => {}); }; pantalla(); document.addEventListener('visibilitychange', pantalla);
    const w = navigator.geolocation.watchPosition((g) => lee(g.coords.latitude, g.coords.longitude, g.coords.accuracy, g.timestamp), (e) => { setAviso(e.code === 1 ? 'denegado' : 'falla'); if (e.code === 1) setModo(null); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 });
    return () => { vivo = false; navigator.geolocation.clearWatch(w); document.removeEventListener('visibilitychange', pantalla); bloqueo?.release().catch(() => {}); };
  }, [modo, id, n, uid]);
  const terminar = async () => { setModo(null); const p = ult.current ?? datos.current.previa; if (p && p.estado !== 'meta') { const q = enKm(ev.recorrido, p.km); await emitir(n, id, { ...p, lat: p.lat ?? q.lat, estado: 'fin' }).catch(() => {}); } escribir(n, id, uid, yo, t.directo.auto.fin, 'auto').catch(() => {}); };
  return { modo, aviso, empezar: setModo, terminar };
}
