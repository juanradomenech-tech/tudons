import { useEffect, useRef, useState } from 'react';
import { crearPasos, crearPausa, crearSeguidor, enKm, simular, type Desde, type Memoria, type Paso, type Posicion } from '@tudons/core';
import { t } from '../i18n/es';
import { alLlegar } from './cambios';
import { cuentaDesde, leerEventos } from './eventos';
import { emitir, escribir, type EventoVivo, type Yo } from './directo';
import { avisar, ES_APP, pedirAvisos } from './nativo';
import { pendienteEn } from '@tudons/core';
import { planDeRuta } from './comidaRuta';
import { textoPaso, textoToca, vozPaso } from './pasos';
import { crearRecuerdos } from './recuerda';
import { decir, leeAvisos } from './voz';
import type { Nube } from './nube';

export type Modo = 'gps' | 'sim';
const CADA_MS = 10_000;
interface Guardado { mem: Memoria; pasos: Paso[]; /** Hasta dónde se ha avisado de comer y beber. */ com?: { seg: number; km: number } }
const K = 'tudons-pasos-', leeG = (id: string): Guardado | null => { try { return JSON.parse(localStorage.getItem(K + id) ?? 'null'); } catch { return null; } }, ponG = (id: string, g: Guardado | null) => { try { if (g) localStorage.setItem(K + id, JSON.stringify(g)); else localStorage.removeItem(K + id); } catch { /* sin almacén */ } };
/** Publica la posición del ciclista: la del GPS o, para probar, una inventada. */
export function useEmision(n: Nube, id: string, ev: EventoVivo, uid: string, yo: Yo, previa: Posicion | null) {
  const [modo, setModo] = useState<Modo | null>(null), [aviso, setAviso] = useState<keyof typeof t.directo.gps | null>(null), [pasos, setPasos] = useState<Paso[]>(() => leeG(id)?.pasos ?? []), [dif, setDif] = useState<number | null>(null), [reloj, setReloj] = useState<{ marcha: number; pausa: boolean } | null>(null), ult = useRef<Posicion | null>(null), datos = useRef({ ev, yo, previa }); datos.current = { ev, yo, previa };
  // Cómo se cuenta el tiempo solo lo sabe el evento de este dispositivo: a quien sigue le llega ya calculado.
  const desde = useRef<Desde>(cuentaDesde(ev)); useEffect(() => { let vivo = true; const f = () => { leerEventos().then((l) => { const e = l.find((x) => x.nube === id); if (vivo && e) desde.current = cuentaDesde(e); }, () => {}); }; f(); const baja = alLlegar(f); return () => { vivo = false; baja(); }; }, [id]);
  useEffect(() => {
    if (!modo) return;
    const { ev, yo, previa } = datos.current, r = ev.recorrido, ahora = () => Date.now() + n.desfase();
    // Si la página se recargó a mitad, se sigue donde estaba.
    const cont = modo === 'gps' && previa && (previa.estado === 'marcha' || previa.estado === 'parado') && ahora() - previa.t < 6 * 3600_000 ? previa : null;
    const g = cont ? leeG(id) : null, hechos: Paso[] = g?.pasos ?? []; setPasos(hechos); setDif(null); setReloj(null); if (!cont) ponG(id, null);
    const sigue = crearSeguidor(r, cont), vigia = crearPasos(r, ev.puntos, ev.objetivoMin ? ev.objetivoMin * 60 : null, ev.inicio, ev.salida, g?.mem ?? (cont ? { salio: cont.ini, hechos: ev.puntos.filter((p) => p.km <= cont.km).map((p) => p.id) } : null), desde.current), pausa = crearPausa(cont && cont.lat !== undefined ? { lat: cont.lat, lon: cont.lon, t: cont.t, parado: g?.mem.parado ?? 0 } : null); let env = 0, vivo = true, come: ReturnType<typeof crearRecuerdos> | null = null, com = g?.com;
    // Si se retoma a mitad sin saber por dónde iba, no se repite lo de antes.
    planDeRuta(id).then((x) => { if (vivo && x) come = crearRecuerdos(x, com ?? (cont ? { seg: (cont.t - cont.ini) / 1000, km: cont.km } : undefined)); }, () => {});
    const auto = (x: string) => escribir(n, id, uid, yo, x, 'auto').catch(() => {});
    const publica = (p: Posicion) => {
      const nuevo = ult.current?.estado !== p.estado; ult.current = p;
      // En la prueba, como si se hubiera salido a la hora oficial.
      const q = modo === 'sim' ? { ...p, t: ev.inicio + (p.t - p.ini), ini: ev.inicio } : p, cruza = vigia.lee(q, pausa.parado), { salio, antes } = vigia.memoria; setDif(vigia.ahora(q)); if (desde.current === 'salgo') setReloj(salio === null ? null : { marcha: Math.max(0, q.t - salio - (pausa.parado - (antes ?? 0))) / 1000, pausa: pausa.enPausa });
      const quiere = leeAvisos(), dice: string[] = []; let golpes = 0, sonado = false;
      for (const x of cruza) { const tx = textoPaso(x, ev.zona), v = vozPaso(x); avisar(tx.aviso.titulo, tx.aviso.texto); sonado = true; dice.push(v.texto); golpes = Math.max(golpes, v.golpes); if (!x.meta) auto(tx.chat); hechos.push(x); }
      const seg = vigia.lleva(q); if (seg !== null) {
        // La memoria avanza también con los avisos apagados: al encenderlos no salen los atrasados.
        const x = p.estado === 'meta' || pausa.enPausa ? null : come?.lee(seg, p.km, pendienteEn(r, p.km) ?? 0); com = { seg, km: p.km };
        if (x && quiere.comer) { const y = textoToca(x); avisar(y.titulo, y.texto); sonado = true; dice.push(y.voz); if (modo === 'gps') ponG(id, { mem: vigia.memoria, pasos: hechos, com }); }
      }
      if (quiere.voz && dice.length) decir(dice.join(' '), { golpes, espera: sonado ? 1.2 : 0, ya: modo === 'sim' });
      if (cruza.length) setPasos([...hechos]);
      if (cruza.length || pausa.enPausa) { if (modo === 'gps') ponG(id, { mem: vigia.memoria, pasos: hechos, com }); }
      if (!nuevo && Date.now() - env < (modo === 'sim' ? 0 : CADA_MS)) return; env = Date.now(); emitir(n, id, p).catch(() => {});
      if (p.estado === 'meta') { auto(t.directo.auto.meta); vivo = false; setModo(null); }
    };
    if (!cont) { ult.current = null; auto(modo === 'sim' ? t.directo.auto.prueba : t.directo.auto.salida); }
    if (modo === 'sim') {
      const s = simular(r, ev.objetivoMin ? ev.objetivoMin * 60 : (r.distanciaKm / 23) * 3600, ev.puntos.filter((p) => p.tipo === 'avituallamiento').map((p) => p.km)); let i = 0;
      const h = setInterval(() => { if (!vivo) return; const rapido = import.meta.env.VITE_NUBE === 'local' || import.meta.env.VITE_EMULADOR ? 120 : 12; let p: Posicion | null = null; for (let k = 0; k < rapido && i < s.lecturas.length; k++) { const l = s.lecturas[i++]; pausa.lee(l.lat, l.lon, l.seg * 1000 + 1); p = sigue(l.lat, l.lon, l.seg * 1000 + 1) ?? p; if (p?.estado === 'meta') break; } if (!p) return;
        // Se publica como si hubiera salido hace el tiempo simulado, para que las horas previstas tengan sentido.
        const a = ahora(); publica({ ...p, t: a, ini: a - p.t }); }, 2000);
      return () => { vivo = false; clearInterval(h); };
    }
    const lee = (lat: number, lon: number, precision: number, t: number) => { if (!vivo || precision > 100) return; setAviso(null); const p = sigue(lat, lon, t + n.desfase()); if (p) { pausa.lee(lat, lon, p.t); publica(p); } };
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
  return { modo, aviso, pasos, dif, reloj, empezar: (m: Modo) => { pedirAvisos(); setModo(m); }, terminar };
}
