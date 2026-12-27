import { useState, type FormEvent } from 'react';
import { telefono } from '@tudons/core';
import { t } from '../i18n/es';
import { compartir, elegirContacto, HAY_AGENDA } from '../lib/nativo';
import { Dialogo } from './Dialogo';
const T = t.invita;
/** Invita por teléfono: abre WhatsApp o Mensajes con el texto y el enlace puestos. Sin número, la persona se elige allí: Safari no deja leer la agenda. El número no se guarda ni pasa por el servidor. */
export function Invitar({ texto, url, onCerrar }: { texto: string; url: string; onCerrar: () => void }) {
  const [tel, setTel] = useState(''), [quien, setQuien] = useState(''), [e, setE] = useState(''), [dice, setDice] = useState(''), msj = `${texto} ${url}`;
  const abre = (como: 'wa' | 'sms') => { const n = telefono(tel); if (!n && tel.trim()) { setE(T.mal); document.getElementById('i-tel')?.focus(); return; } setE('');
    window.open(como === 'wa' ? `https://wa.me/${n?.slice(1) ?? ''}?text=${encodeURIComponent(msj)}` : `sms:${n ?? ''}?&body=${encodeURIComponent(msj)}`, como === 'wa' ? '_blank' : '_self'); setDice(n ? T.abierto(quien || n) : T.elige); setTel(''); setQuien(''); };
  const agenda = async () => { setE(''); try { const c = await elegirContacto(); if (c?.numero) { setTel(c.numero); setQuien(c.nombre ?? ''); } } catch { setE(T.sinAgenda); } };
  return <Dialogo titulo={T.titulo} onCerrar={onCerrar}><form onSubmit={(x: FormEvent) => { x.preventDefault(); abre('wa'); }} noValidate>
    {HAY_AGENDA ? <button type="button" className="b sec ancho-t agenda" onClick={agenda}>{T.agenda}</button> : <p>{T.vacio}</p>}
    <label className="campo">{T.tel}<input id="i-tel" type="tel" inputMode="tel" autoComplete="off" maxLength={22} value={tel} onChange={(x) => { setTel(x.target.value); setQuien(''); setE(''); }} aria-invalid={!!e} aria-describedby="i-e" />{e ? <span className="error" id="i-e" role="alert">{e}</span> : quien && <span className="ayuda" id="i-e">{quien}</span>}</label>
    <div className="acciones izq"><button className="b">{T.wa}</button><button type="button" className="b sec" onClick={() => abre('sms')}>{T.sms}</button></div>
    <p role="status">{dice}</p><p className="ayuda">{T.como}</p><p className="o">{t.nube.o}</p>
    <div className="acciones izq"><button type="button" className="b sec" onClick={async () => { if (!(await compartir(texto, url))) navigator.clipboard.writeText(msj).then(() => setDice(t.directo.copiado), () => setDice(url)); }}>{T.otra}</button><button type="button" className="b texto" onClick={onCerrar}>{t.comun.cerrar}</button></div>
  </form></Dialogo>;
}
