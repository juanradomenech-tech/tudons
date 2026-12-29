import { useEffect, useState } from 'react';
import type { ClaseLugar, Lugar, PuntoRecorrido, Recorrido } from '@tudons/core';
import { t } from '../i18n/es';
import { nuevoId } from '../lib/eventos';
import { ent, km1 } from '../lib/formato';
import { buscarLugares } from '../lib/lugares';
import { Dialogo } from './Dialogo';
const T = t.lugares, CLASES: ClaseLugar[] = ['pueblo', 'puerto', 'fuente', 'gasolinera', 'cafeteria', 'bar'], nombre = (l: Lugar) => (l.vuelta ? T.paso(l.nombre, l.vuelta) : l.nombre);
/** Propone los pueblos, puertos y sitios donde parar que hay en el mapa. Solo se añade lo que se marca. */
export function Lugares({ r, puntos, onAnadir, onCorrige, onCerrar }: { /** Los mismos puntos, con el tipo arreglado. */ onCorrige: (l: PuntoRecorrido[]) => void; r: Recorrido; puntos: PuntoRecorrido[]; onAnadir: (l: PuntoRecorrido[]) => void; onCerrar: () => void }) {
  const [l, setL] = useState<Lugar[] | null>(null), [mal, setMal] = useState(false), [si, setSi] = useState<Set<string>>(new Set()), [vez, setVez] = useState(0), [cambio, setCambio] = useState(0), [situa, setSitua] = useState(0), [ve, setVe] = useState<ClaseLugar | null>(null), clases = l ? CLASES.filter((c) => l.some((x) => x.clase === c)) : [];
  useEffect(() => { let vivo = true; setMal(false); setL(null); buscarLugares(r, puntos).then(({ l: x, puestos }) => { if (!vivo) return; if (puestos) { onCorrige(puestos); setCambio(puestos.filter((p, i) => p.tipo !== puntos[i].tipo).length); setSitua(puestos.filter((p, i) => p.sitio !== puntos[i].sitio).length); } setL(x); setSi(new Set(x.filter((y) => y.clase === 'pueblo' || y.clase === 'puerto').map((y) => y.id))); }, () => vivo && setMal(true)); return () => { vivo = false; }; }, [vez]);
  const pon = (id: string) => setSi((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  return <Dialogo titulo={T.titulo} onCerrar={onCerrar}>{cambio > 0 && <p role="status">{T.corregidos(cambio)}</p>}{situa > 0 && <p role="status">{T.situados(situa)}</p>}
    {mal ? <><p className="error" role="alert">{T.mal}</p><div className="acciones"><button className="b sec" onClick={onCerrar}>{t.comun.cancelar}</button><button className="b" onClick={() => setVez(vez + 1)}>{T.otra}</button></div></>
      : !l ? <p role="status">{T.busca}</p> : !l.length ? <><p>{T.nada}</p><div className="acciones"><button className="b" onClick={onCerrar}>{t.comun.cerrar}</button></div></>
        : <form onSubmit={(e) => { e.preventDefault(); onAnadir(l.filter((x) => si.has(x.id)).map((x) => ({ id: nuevoId(), km: x.km, tipo: x.tipo, nombre: nombre(x), ...(x.sitio ? { sitio: x.sitio, ...(x.aKm ? { aKm: x.aKm } : {}) } : {}) }))); }}><p className="ayuda">{T.elige}</p>
          {clases.length > 1 && <div className="elige" role="group" aria-label={T.ver}>{[null, ...clases].map((c) => <button type="button" key={c ?? 'todo'} aria-pressed={ve === c} onClick={() => setVe(c)}>{c ? T.varios[c] : T.todos}</button>)}</div>}
          <ul className="lugares">{l.filter((x) => !ve || x.clase === ve).map((x) => <li key={x.id}><label className="casilla"><input type="checkbox" checked={si.has(x.id)} onChange={() => pon(x.id)} /><span><b>{nombre(x)}</b><small>{T.clase[x.clase]}{x.sitio ? ` ${T.en(x.sitio, x.aKm)}` : ''}{x.ele ? `, ${ent(x.ele)} m` : ''}</small></span><span className="r-km">{km1(x.km)}</span></label></li>)}</ul>
          <div className="acciones"><button type="button" className="b sec" onClick={onCerrar}>{t.comun.cancelar}</button><button className="b" disabled={!si.size}>{T.anadir(si.size)}</button></div></form>}
    <p className="ayuda">{T.fuente}</p></Dialogo>;
}
