import { useState, type FormEvent } from 'react';
import type { PuntoRecorrido, TipoPunto } from '@tudons/core';
import { t } from '../i18n/es';
import { aNumero, km1 } from '../lib/formato';
import { nuevoId } from '../lib/eventos';
import { Dialogo } from './Dialogo';
import { IconoTipo } from './Iconos';

interface Props { punto: PuntoRecorrido | null; kmInicial: number | null; maxKm: number; onGuardar: (p: PuntoRecorrido) => void; onQuitar: (id: string) => void; onCerrar: () => void }
export function FormPunto({ punto, kmInicial, maxKm, onGuardar, onQuitar, onCerrar }: Props) {
  const [tipo, setTipo] = useState<TipoPunto>(punto?.tipo ?? 'avituallamiento'), [nombre, setNombre] = useState(punto?.nombre ?? '');
  const [km, setKm] = useState(punto ? km1(punto.km) : kmInicial !== null ? km1(kmInicial) : ''), [corte, setCorte] = useState(punto?.corte ?? ''), [e, setE] = useState<{ km?: string; corte?: string }>({});
  // Se acepta «1.234,5» (como lo muestra la app) y también «23.5».
  const leer = (s: string) => aNumero(s.includes(',') ? s.replace(/\./g, '') : s);
  const enviar = (ev: FormEvent) => {
    ev.preventDefault();
    let n = punto && km === km1(punto.km) ? punto.km : leer(km);
    if (n > maxKm && n - maxKm < 0.06) n = maxKm;
    const err = { km: !(n >= 0 && n <= maxKm) ? t.punto.e.km(km1(maxKm)) : undefined, corte: tipo === 'corte' && !corte ? t.punto.e.corte : undefined };
    setE(err);
    if (err.km || err.corte) { document.getElementById(err.km ? 'p-km' : 'p-corte')?.focus(); return; }
    // La localidad vale mientras el punto no se mueva.
    const lo = punto?.sitio && Math.abs(n - punto.km) < 0.05 ? { sitio: punto.sitio, ...(punto.aKm ? { aKm: punto.aKm } : {}) } : {};
    onGuardar({ id: punto?.id ?? nuevoId(), ...lo, km: n, tipo, nombre: nombre.trim() || t.punto.tipos[tipo], ...(corte ? { corte } : {}) });
  };
  return (
    <Dialogo titulo={punto ? t.punto.editar : t.punto.nuevo} onCerrar={onCerrar}>
      <form onSubmit={enviar} noValidate>
        <fieldset><legend>{t.punto.tipo}</legend><div className="opciones">{(Object.keys(t.punto.tipos) as TipoPunto[]).map((k) => <label key={k}><input type="radio" name="tipo" checked={tipo === k} onChange={() => setTipo(k)} /><span><IconoTipo tipo={k} />{t.punto.tipos[k]}</span></label>)}</div></fieldset>
        <label className="campo">{t.punto.nombre}<input value={nombre} maxLength={60} onChange={(x) => setNombre(x.target.value)} /></label>
        <div className="dos">
          <label className="campo">{t.punto.km}<input id="p-km" inputMode="decimal" value={km} onChange={(x) => { setKm(x.target.value); setE((s) => ({ ...s, km: undefined })); }} aria-invalid={!!e.km} aria-describedby="e-km" />{e.km && <span className="error" id="e-km">{e.km}</span>}</label>
          <label className="campo">{tipo === 'corte' ? t.punto.corteObligada : t.punto.corte}<input id="p-corte" type="time" value={corte} onChange={(x) => { setCorte(x.target.value); setE((s) => ({ ...s, corte: undefined })); }} aria-invalid={!!e.corte} aria-describedby="e-corte" />{e.corte && <span className="error" id="e-corte">{e.corte}</span>}</label>
        </div>
        <div className="acciones">{punto && <button type="button" className="b texto peligro" onClick={() => onQuitar(punto.id)}>{t.punto.quitar}</button>}<button type="button" className="b sec" onClick={onCerrar}>{t.comun.cancelar}</button><button className="b">{t.comun.guardar}</button></div>
      </form>
    </Dialogo>
  );
}
