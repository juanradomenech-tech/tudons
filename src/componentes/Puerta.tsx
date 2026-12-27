import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { movilEspanol } from '@tudons/core';
import { t } from '../i18n/es';
import { textoError, type Yo } from '../lib/directo';
import { HAY_NUBE, type Nube, type Verificar } from '../lib/nube';
import { useSesion } from '../lib/sesion';
const T = t.nube;

/** Pide el móvil, el código y el nombre. Al terminar enseña el contenido. */
export function Puerta({ motivo, children }: { motivo: keyof typeof T.motivo; children: (n: Nube, uid: string, yo: Yo) => ReactNode }) {
  const s = useSesion();
  if (!HAY_NUBE) return <main className="hoja estrecha"><p>{T.noHay}</p></main>;
  if (s.falla) return <main className="hoja estrecha"><p role="alert">{T.sinConexion}</p><p className="acciones izq"><button className="b" onClick={() => location.reload()}>{T.reintentar}</button></p></main>;
  if (s.cargando || !s.n) return <main className="hoja estrecha"><p role="status">{T.conectando}</p></main>;
  if (s.uid && s.yo) return <>{children(s.n, s.uid, s.yo)}</>;
  return <main className="hoja estrecha">{s.uid ? <Nombre n={s.n} uid={s.uid} /> : <Movil n={s.n} motivo={motivo} />}</main>;
}
function Movil({ n, motivo }: { n: Nube; motivo: keyof typeof T.motivo }) {
  const [tel, setTel] = useState(''), [ver, setVer] = useState<Verificar | null>(null), [cod, setCod] = useState(''), [e, setE] = useState(''), [ocupa, setOcupa] = useState(false), [seg, setSeg] = useState(0), robot = useRef<HTMLDivElement>(null);
  useEffect(() => { if (seg <= 0) return; const h = setTimeout(() => setSeg(seg - 1), 1000); return () => clearTimeout(h); }, [seg]);
  const pedir = async (x?: FormEvent) => {
    x?.preventDefault(); const m = movilEspanol(tel); if (!m) { setE(T.faltaMovil); document.getElementById('a-tel')?.focus(); return; }
    setOcupa(true); setE(''); try { const v = await n.pedirCodigo(m, robot.current!); setVer(() => v); setCod(''); setSeg(30); } catch (y) { setE(textoError(y)); } setOcupa(false);
  };
  const comprobar = async (x: FormEvent) => { x.preventDefault(); if (cod.length !== 6) { setE(T.e.codigo); return; } setOcupa(true); setE(''); try { await ver!(cod); } catch (y) { setE(textoError(y)); setOcupa(false); } };
  const err = e && <span className="error" id="a-e" role="alert">{e}</span>;
  return <><h1>{T.entrar}</h1><p className="entradilla">{T.motivo[motivo]}</p>
    {!ver ? <form onSubmit={pedir} noValidate><label className="campo">{T.movil}<input id="a-tel" type="tel" inputMode="tel" autoComplete="tel" maxLength={18} value={tel} onChange={(x) => { setTel(x.target.value); setE(''); }} aria-invalid={!!e} aria-describedby="a-e" />{err || <span className="ayuda">{T.ayudaMovil}</span>}</label>
      <div className="acciones izq"><button className="b" disabled={ocupa}>{ocupa ? T.enviando : T.enviar}</button></div>
      <p className="ayuda">{T.robot} <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">{T.robotPriv}</a> {T.robotY} <a href="https://policies.google.com/terms" target="_blank" rel="noopener">{T.robotCond}</a>.</p></form>
    : <form onSubmit={comprobar} noValidate><label className="campo">{T.codigo}<input className="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={cod} onChange={(x) => { setCod(x.target.value.replace(/\D/g, '')); setE(''); }} aria-invalid={!!e} aria-describedby="a-e" />{err || <span className="ayuda">{T.enviado(tel)}</span>}</label>
      <div className="acciones izq"><button className="b" disabled={ocupa}>{ocupa ? T.comprobando : T.comprobar}</button>{seg > 0 ? <span className="ayuda" style={{ alignSelf: 'center' }}>{T.espera(seg)}</span> : <button type="button" className="b sec" disabled={ocupa} onClick={() => pedir()}>{T.otraVez}</button>}<button type="button" className="b texto" onClick={() => { setVer(null); setE(''); }}>{T.cambiar}</button></div></form>}
    <div ref={robot} /></>;
}
function Nombre({ n, uid }: { n: Nube; uid: string }) {
  const [nombre, setNombre] = useState(''), [ok, setOk] = useState(false), [e, setE] = useState('');
  const enviar = async (x: FormEvent) => { x.preventDefault(); if (!nombre.trim()) return setE(T.faltaNombre); if (!ok) return setE(T.faltaAcepto); try { await n.poner({ [`usuarios/${uid}`]: { nombre: nombre.trim(), condiciones: n.AHORA } }); } catch (y) { setE(textoError(y)); } };
  return <><h1>{T.nombre}</h1><p className="entradilla">{T.nombreAyuda}</p><form onSubmit={enviar} noValidate><label className="campo">{t.form.nombre}<input autoComplete="given-name" autoFocus maxLength={40} value={nombre} onChange={(x) => { setNombre(x.target.value); setE(''); }} /></label>
    <label className="casilla"><input type="checkbox" checked={ok} onChange={(x) => { setOk(x.target.checked); setE(''); }} /><span>{T.acepto} <Link to="/legal" target="_blank">{T.condiciones}</Link>.</span></label>{e && <span className="error" role="alert">{e}</span>}<div className="acciones izq"><button className="b">{T.seguir}</button></div></form></>;
}
