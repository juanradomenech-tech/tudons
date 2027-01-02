import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { movilEspanol } from '@tudons/core';
import { t } from '../i18n/es';
import { textoError, type Yo } from '../lib/directo';
import { ES_APP } from '../lib/nativo';
import { HAY_NUBE, type Nube, type Verificar } from '../lib/nube';
import { useSesion } from '../lib/sesion';
import { codigoBien, codigoPendiente, limpiaCodigo, ponPendiente, type ErrorAmigo } from '../lib/amigos';
const T = t.nube;

/** Pide entrar y, la primera vez, el nombre. Al terminar enseña el contenido. */
export function Puerta({ motivo, children }: { motivo: keyof typeof T.motivo; children: (n: Nube, uid: string, yo: Yo) => ReactNode }) {
  const s = useSesion();
  if (!HAY_NUBE) return <main className="hoja estrecha"><p>{T.noHay}</p></main>;
  if (s.falla) return <main className="hoja estrecha"><p role="alert">{T.sinConexion}</p><p className="acciones izq"><button className="b" onClick={() => location.reload()}>{T.reintentar}</button></p></main>;
  if (s.cargando || !s.n) return <main className="hoja estrecha"><p role="status">{T.conectando}</p></main>;
  if (s.uid && s.yo) return <>{children(s.n, s.uid, s.yo)}</>;
  return <main className="hoja estrecha">{s.uid ? <Nombre n={s.n} uid={s.uid} datos={motivo !== 'seguir'} /> : <Acceso n={s.n} motivo={motivo} />}</main>;
}
/** Google, correo o móvil. */
function Acceso({ n, motivo }: { n: Nube; motivo: keyof typeof T.motivo }) {
  const [como, setComo] = useState<'correo' | 'movil'>(motivo === 'cuenta' ? 'correo' : 'movil'), [e, setE] = useState(''), [ocupa, setOcupa] = useState(false);
  const con = async (f: () => Promise<void>) => { setOcupa(true); setE(''); try { await f(); } catch (y) { setE(textoError(y)); setOcupa(false); } };
  return <><h1>{T.entrar}</h1><p className="entradilla">{T.motivo[motivo]}</p>
    {ES_APP && <button className="b google apple" disabled={ocupa} onClick={() => con(() => n.entrarApple())}><LogoApple />{T.apple}</button>}<button className="b sec google" disabled={ocupa} onClick={() => con(() => n.entrarGoogle())}><LogoGoogle />{T.google}</button>{e && <p className="error" role="alert">{e}</p>}
    <p className="o">{T.o}</p>
    <fieldset className="campo"><legend>{T.como}</legend><div className="opciones">{(['correo', 'movil'] as const).map((k) => <label key={k}><input type="radio" name="como" checked={como === k} onChange={() => setComo(k)} /><span>{k === 'correo' ? T.conCorreo : T.conMovil}</span></label>)}</div></fieldset>
    {como === 'correo' ? <PorCorreo n={n} /> : <PorMovil pedirCodigo={(m, a) => n.pedirCodigo(m, a)} />}<p className="ayuda">{T.yaEres}</p></>;
}
const LogoApple = () => <svg width="18" height="22" viewBox="0 0 384 512" aria-hidden="true"><path fill="currentColor" d="M318.700 268.700c-.2-36.7 16.4-64.4 50-84.800-18.800-26.900-47.200-41.700-84.700-44.600-35.500-2.800-74.300 20.700-88.500 20.700-15 0-49.400-19.700-76.400-19.700C63.300 141.200 4 184.800 4 273.500q0 39.300 14.400 81.200c12.800 36.700 59 126.700 107.200 125.200 25.200-.6 43-17.900 75.800-17.900 31.800 0 48.300 17.900 76.400 17.900 48.600-.7 90.400-82.500 102.600-119.300-65.200-30.700-61.700-90-61.700-91.900zm-56.600-164.200c27.300-32.400 24.800-61.900 24-72.500-24.100 1.400-52 16.400-67.900 34.900-17.500 19.800-27.800 44.300-25.600 71.900 26.100 2 49.900-11.400 69.500-34.300z"/></svg>;
const LogoGoogle = () => <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.600l6.9-6.900C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.200l8 6.200C12.4 13.7 17.7 9.5 24 9.500z"/><path fill="#4285F4" d="M47 24.500c0-1.6-.1-3.1-.4-4.500H24v9h12.900c-.6 3-2.2 5.5-4.8 7.200l7.7 6C44.4 38 47 31.8 47 24.500z"/><path fill="#FBBC05" d="M10.5 28.600c-.5-1.5-.8-3-.8-4.600s.3-3.2.8-4.600l-8-6.200C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.800l7.9-6.200z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.800l-7.7-6c-2.2 1.4-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.900l-8 6.200C6.5 42.6 14.6 48 24 48z"/></svg>;
const correoBien = (c: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c);
export function PorCorreo({ n, unir, alTerminar }: { n: Nube; unir?: boolean; alTerminar?: () => void }) {
  const [nueva, setNueva] = useState(!!unir), [c, setC] = useState(''), [k, setK] = useState(''), [e, setE] = useState(''), [dice, setDice] = useState(''), [ocupa, setOcupa] = useState(false);
  const enviar = async (x: FormEvent) => {
    x.preventDefault(); setDice(''); const m = c.trim().toLowerCase(); if (!correoBien(m)) return setE(T.e.correoMal); if (nueva && k.length < 8) return setE(T.e.claveCorta); if (!k) return setE(T.e.clave);
    setOcupa(true); setE(''); try { await (unir ? n.unirCorreo(m, k) : nueva ? n.crearCorreo(m, k) : n.entrarCorreo(m, k)); alTerminar?.(); } catch (y) { setE(textoError(y)); } setOcupa(false);
  };
  const olvide = async () => { const m = c.trim().toLowerCase(); if (!correoBien(m)) return setE(T.faltaCorreo); setE(''); try { await n.recuperarClave(m); setDice(T.recuperar(m)); } catch (y) { setE(textoError(y)); } };
  return <form onSubmit={enviar} noValidate><label className="campo">{T.correo}<input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" maxLength={120} value={c} onChange={(x) => { setC(x.target.value); setE(''); }} aria-describedby="c-e" /></label>
    <label className="campo">{nueva ? T.claveNueva : T.clave}<input type="password" autoComplete={nueva ? 'new-password' : 'current-password'} maxLength={100} value={k} onChange={(x) => { setK(x.target.value); setE(''); }} aria-describedby="c-e" /></label>{e && <span className="error" id="c-e" role="alert">{e}</span>}
    <div className="acciones izq"><button className="b" disabled={ocupa}>{unir ? T.anadir : nueva ? T.crear : T.comprobar}</button>{!unir && <button type="button" className="b sec" onClick={() => { setNueva(!nueva); setE(''); setDice(''); }}>{nueva ? T.tengo : T.noTengo}</button>}{!nueva && <button type="button" className="b texto" onClick={olvide}>{T.olvide}</button>}</div><p role="status">{dice}</p></form>;
}
export function PorMovil({ pedirCodigo, alTerminar }: { pedirCodigo: (tel: string, ancla: HTMLElement) => Promise<Verificar>; alTerminar?: () => void }) {
  const [tel, setTel] = useState(''), [ver, setVer] = useState<Verificar | null>(null), [cod, setCod] = useState(''), [e, setE] = useState(''), [ocupa, setOcupa] = useState(false), [seg, setSeg] = useState(0), robot = useRef<HTMLDivElement>(null);
  useEffect(() => { if (seg <= 0) return; const h = setTimeout(() => setSeg(seg - 1), 1000); return () => clearTimeout(h); }, [seg]);
  const pedir = async (x?: FormEvent) => {
    x?.preventDefault(); const m = movilEspanol(tel); if (!m) { setE(T.faltaMovil); document.getElementById('a-tel')?.focus(); return; }
    setOcupa(true); setE(''); try { const v = await pedirCodigo(m, robot.current!); setVer(() => v); setCod(''); setSeg(30); } catch (y) { setE(textoError(y)); } setOcupa(false);
  };
  const comprobar = async (x: FormEvent) => { x.preventDefault(); if (cod.length !== 6) { setE(T.e.codigo); return; } setOcupa(true); setE(''); try { await ver!(cod); alTerminar?.(); } catch (y) { setE(textoError(y)); setOcupa(false); } };
  const err = e && <span className="error" id="a-e" role="alert">{e}</span>;
  return <>
    {!ver ? <form onSubmit={pedir} noValidate><label className="campo">{T.movil}<input id="a-tel" type="tel" inputMode="tel" autoComplete="tel" maxLength={18} value={tel} onChange={(x) => { setTel(x.target.value); setE(''); }} aria-invalid={!!e} aria-describedby="a-e" />{err || <span className="ayuda">{T.ayudaMovil}</span>}</label>
      <div className="acciones izq"><button className="b" disabled={ocupa}>{ocupa ? T.enviando : T.enviar}</button></div>
      <p className="ayuda">{T.robot} <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">{T.robotPriv}</a> {T.robotY} <a href="https://policies.google.com/terms" target="_blank" rel="noopener">{T.robotCond}</a>.</p></form>
    : <form onSubmit={comprobar} noValidate><label className="campo">{T.codigo}<input className="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={cod} onChange={(x) => { setCod(x.target.value.replace(/\D/g, '')); setE(''); }} aria-invalid={!!e} aria-describedby="a-e" />{err || <span className="ayuda">{T.enviado(tel)}</span>}</label>
      <div className="acciones izq"><button className="b" disabled={ocupa}>{ocupa ? T.comprobando : T.comprobar}</button>{seg > 0 ? <span className="ayuda" style={{ alignSelf: 'center' }}>{T.espera(seg)}</span> : <button type="button" className="b sec" disabled={ocupa} onClick={() => pedir()}>{T.otraVez}</button>}<button type="button" className="b texto" onClick={() => { setVer(null); setE(''); }}>{T.cambiar}</button></div></form>}
    <div ref={robot} /></>;
}
function Nombre({ n, uid, datos }: { n: Nube; uid: string; datos: boolean }) {
  const [guarda, setGuarda] = useState(false), [nombre, setNombre] = useState(''), [ok, setOk] = useState(false), [e, setE] = useState(''), [hay, setHay] = useState(false), [cod, setCod] = useState(codigoPendiente), [ocupa, setOcupa] = useState(false);
  useEffect(() => n.oir<boolean>('ajustes/amigos', (v) => setHay(v === true), () => setHay(false)), [n]);
  const enviar = async (x: FormEvent) => { x.preventDefault(); if (!nombre.trim()) return setE(T.faltaNombre); if (!ok) return setE(T.faltaAcepto);
    // Se comprueba antes de crear la cuenta. Si no hay conexión, se queda apuntado y se intenta después.
    if (hay) { if (cod && !codigoBien(cod)) return setE(t.amigos.e.codigo); if (cod) { setOcupa(true); try { const r = await n.llamar<{ error?: ErrorAmigo }>('amigo', { accion: 'mirar', codigo: cod }); if (r.error === 'codigo') { setOcupa(false); return setE(t.amigos.e.codigo); } } catch { /* después */ } setOcupa(false); } ponPendiente(cod || null); }
    try { await n.poner({ [`usuarios/${uid}`]: { nombre: nombre.trim(), condiciones: n.AHORA, ...(datos && guarda ? { datos: n.AHORA } : {}) } }); } catch (y) { setE(textoError(y)); } };
  return <><h1>{T.nombre}</h1><p className="entradilla">{T.nombreAyuda}</p><form onSubmit={enviar} noValidate><label className="campo">{t.form.nombre}<input autoComplete="given-name" autoFocus maxLength={40} value={nombre} onChange={(x) => { setNombre(x.target.value); setE(''); }} /></label>
    <label className="casilla"><input type="checkbox" checked={ok} onChange={(x) => { setOk(x.target.checked); setE(''); }} /><span>{T.acepto} <Link to="/legal" target={ES_APP ? undefined : '_blank'}>{T.condiciones}</Link>.</span></label>{datos && <label className="casilla"><input type="checkbox" checked={guarda} onChange={(x) => setGuarda(x.target.checked)} /><span>{T.aceptoDatos}</span></label>}{hay && <label className="campo">{t.amigos.campo}<input autoComplete="off" autoCapitalize="characters" maxLength={8} value={cod} onChange={(x) => { setCod(limpiaCodigo(x.target.value)); setE(''); }} /><span className="ayuda">{t.amigos.campoAyuda}</span></label>}{e && <span className="error" role="alert">{e}</span>}<div className="acciones izq"><button className="b" disabled={ocupa}>{T.seguir}</button></div></form></>;
}
