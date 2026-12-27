import { useEffect, useMemo, useRef, useState } from 'react';
import { simular, situar } from '@tudons/core';
import type { Evento } from './eventos';

export type EstadoSim = 'marcha' | 'parado' | 'sinSenal' | 'meta';
export interface Directo { km: number; seg: number; antiguedad: number; estado: EstadoSim }

/** Reproduce una salida inventada pasando cada lectura por el mismo cálculo que usará el seguimiento real. */
export function useSimulacion(ev: Evento, activa: boolean) {
  const sim = useMemo(() => activa ? simular(ev.recorrido, (ev.objetivoMin ? ev.objetivoMin * 60 : (ev.recorrido.distanciaKm / 24) * 3600), ev.puntos.filter((p) => p.tipo === 'avituallamiento').map((p) => p.km)) : null, [activa, ev]);
  const [rapidez, setRapidez] = useState(300), [corre, setCorre] = useState(true), [dir, setDir] = useState<Directo | null>(null);
  const est = useRef({ reloj: 0, i: 0, km: 0, seg: 0, hist: [] as { seg: number; km: number }[] });
  const reiniciar = () => { est.current = { reloj: 0, i: 0, km: 0, seg: 0, hist: [] }; setDir(null); setCorre(true); };
  useEffect(reiniciar, [sim]);

  useEffect(() => {
    if (!sim || !corre) return;
    let antes = performance.now();
    const h = setInterval(() => {
      const ahora = performance.now(), e = est.current;
      e.reloj = Math.min(sim.duracion, e.reloj + ((ahora - antes) / 1000) * rapidez); antes = ahora;
      const mudo = sim.cortes.some((c) => e.reloj >= c.ini && e.reloj < c.fin);
      // Al volver la cobertura llegan de golpe los puntos guardados en el móvil.
      while (!mudo && e.i < sim.lecturas.length && sim.lecturas[e.i].seg <= e.reloj) {
        const l = sim.lecturas[e.i++];
        const a = situar(ev.recorrido, l.lat, l.lon, e.hist.length ? { km: e.km, segundos: l.seg - e.seg } : undefined);
        if (!a.fuera) e.km = a.km;
        e.seg = l.seg; e.hist.push({ seg: l.seg, km: e.km }); if (e.hist.length > 7) e.hist.shift();
      }
      const fin = e.i >= sim.lecturas.length, p = e.hist[0];
      const quieto = e.hist.length > 6 && e.km - p.km < 0.03;
      setDir({ km: fin ? ev.recorrido.distanciaKm : e.km, seg: e.seg, antiguedad: e.reloj - e.seg, estado: fin ? 'meta' : mudo ? 'sinSenal' : quieto ? 'parado' : 'marcha' });
      if (fin) setCorre(false);
    }, 200);
    return () => clearInterval(h);
  }, [sim, corre, rapidez, ev]);
  return { dir, rapidez, setRapidez, corre, setCorre, reiniciar };
}
