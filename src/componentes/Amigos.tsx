import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { t } from '../i18n/es';
import { codigoBien, codigoPendiente, DEFINITIVO, enlaceAmigo, ganados, limpiaCodigo, ponPendiente, ponVisto, premiosDe, useAmigos, visto, type ErrorAmigo } from '../lib/amigos';
import { alCambiar } from '../lib/cambios';
import { fechaCorta } from '../lib/formato';
import { leerSalidas } from '../lib/salidas';
import { useSesion } from '../lib/sesion';
import { Invitar } from './Invitar';
const T = t.amigos, dia = (x: number) => fechaCorta(new Date(x).toLocaleDateString('sv-SE'));

/** Sin pantalla: apunta quién ha invitado y, con la primera salida, avisa al servidor. Si falla, se intenta otra vez en la próxima ocasión. */
export function SincroAmigos() {
  const { n, uid } = useSesion(), a = useAmigos(), lista = !!a, inv = a?.invitado, en = useRef(false);
  useEffect(() => {
    if (!n || !uid || !lista || (!inv && !codigoPendiente()) || inv?.hecho) return; let vivo = true;
    const corre = async () => {
      if (en.current) return; en.current = true;
      try {
        const c = codigoPendiente();
        if (c && inv) ponPendiente(null);
        else if (c) { const r = await n.llamar<{ error?: ErrorAmigo }>('amigo', { accion: 'usar', codigo: c }); if (!r.error || DEFINITIVO.includes(r.error)) ponPendiente(null); }
        if (inv) { const s = (await leerSalidas()).find((x) => !x.ejemplo); if (s) await n.llamar('amigo', { accion: 'premio', salida: s.principal }); }
      } catch { /* sin conexión */ } en.current = false;
    };
    corre(); const q = alCambiar(() => vivo && corre()); return () => { vivo = false; q(); };
  }, [n, uid, lista, inv?.por, inv?.hecho]);
  return null;
}
/** En la portada: alguien que invitaste ya usa Tudons. */
export function AvisoAmigos() {
  const a = useAmigos(), { plan } = useSesion(), [v, setV] = useState(visto), n = premiosDe(a).filter((p) => p.t > v); if (!n.length) return null;
  const dias = n.reduce((s, p) => s + p.dias, 0);
  return <section className="amigos-av" role="status"><p><b>{T.gracias(n.map((p) => p.nombre))}</b> {plan.siempre ? '' : dias ? (plan.guardado ? T.guardado(dias) : T.sumado(dias)) : T.tope}</p><button className="b sec" onClick={() => { ponVisto(n[0].t); setV(n[0].t); }}>{t.avisos.vale}</button></section>;
}
/** En Perfil. */
export function Amigos() {
  const { n } = useSesion(), a = useAmigos(), [abre, setAbre] = useState(false), [e, setE] = useState(false), pide = !!n && !!a && !a.codigo;
  useEffect(() => { if (pide) n!.llamar<{ error?: string }>('amigo', { accion: 'codigo' }).then((r) => setE(!!r.error), () => setE(true)); }, [pide, n]);
  if (!a) return null; const l = premiosDe(a), g = ganados(a, Date.now());
  return <section className="cuenta" id="amigos"><h2>{T.titulo}</h2><p>{T.intro}</p>
    {a.codigo ? <><p className="amigos-c"><span>{T.codigo}</span> <b>{a.codigo}</b></p><div><button className="b" onClick={() => setAbre(true)}>{T.invitar}</button></div></> : <p role="status">{e ? T.fallo : T.creando}</p>}
    {l.length > 0 && <><h3>{T.van(g)}</h3><ul className="amigos-l">{l.map((p) => <li key={p.t}><b>{p.nombre}</b><span>{dia(p.t)}</span><span>{p.dias ? T.dias(p.dias) : T.sinDias}</span></li>)}</ul></>}
    {a.invitado && !a.invitado.hecho && <p>{T.falta(a.invitado.por)}</p>}
    <p className="ayuda">{T.letra} <Link to="/legal">{t.legal.titulo}</Link>.</p>
    {abre && a.codigo && <Invitar texto={T.mensaje(a.codigo)} url={enlaceAmigo(a.codigo)} onCerrar={() => setAbre(false)} />}</section>;
}
/** Página a la que llega el enlace. */
export function Amigo() {
  const { codigo = '' } = useParams(), { uid, yo, cargando } = useSesion(), c = limpiaCodigo(codigo), bien = codigoBien(c);
  useEffect(() => { document.title = `${T.llegaT} · ${t.app}`; if (bien && !cargando && !yo) ponPendiente(c); }, [c, bien, cargando, yo]);
  return <main className="hoja estrecha"><h1>{T.llegaT}</h1><p className="entradilla">{!bien ? T.e.codigo : yo ? T.yaTienes : T.llega}</p><p className="acciones izq">{uid && yo ? <Link className="b" to="/">{T.abrir}</Link> : <><Link className="b" to="/entrar">{t.nube.registroB}</Link><Link className="b sec" to="/eventos">{T.mirar}</Link></>}</p></main>;
}
