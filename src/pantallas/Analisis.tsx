import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { carga, derivaFiable, DURACIONES, LIMITES_FC, LIMITES_W, media, mismoPuerto, porSegundo, recorridoDe, tiempoEnZonas, usoMarchas, type Ciclista, type Grabacion, type PuertoSubido, type Series } from '@tudons/core';
import { t } from '../i18n/es';
import { crono, diaLocal, duracion, ent, fechaCorta, fechaLarga, horaLocal, horasMin, km1, pct } from '../lib/formato';
import { borrarSalida, deducir, diferenciaPulso, guardarSalida, leerCiclista, leerSalidas, leerSeries, type Salida } from '../lib/salidas';
import { alLlegar } from '../lib/cambios';
import { cargas } from '../lib/forma';
import { Arcos, type Arco } from '../componentes/Arcos';
import { Dato } from '../componentes/Dato';
import { Dialogo } from '../componentes/Dialogo';
import { Grafica } from '../componentes/Grafica';
import { NotaSalida } from '../componentes/Nota';
import { Preparacion } from '../componentes/Preparacion';
import { SalidaWhoop } from '../componentes/Whoop';
import { diaDe, entrenoDe, useWhoop } from '../lib/whoop';
import { Perfil } from '../componentes/Perfil';
const Mapa = lazy(() => import('../componentes/Mapa'));
const hay = (x: number) => !Number.isNaN(x), T = t.analisis;

interface Todo { s: Salida; d: Series; otras: Salida[]; yo: Ciclista; dif: number | null }
export function Analisis() {
  const { id } = useParams(), [v, setV] = useState<Todo | null | undefined>();
  const cargar = async () => { const todas = await leerSalidas(), s = todas.find((x) => x.id === id); if (!s) return setV(null); document.title = `${s.nombre} · ${t.app}`; setV({ s, d: await leerSeries(s), otras: todas.filter((x) => x.id !== id && !x.ejemplo === !s.ejemplo), yo: await leerCiclista(), dif: await diferenciaPulso(s) }); };
  useEffect(() => { setV(undefined); cargar().catch(() => setV(null)); return alLlegar(() => { cargar().catch(() => {}); }); }, [id]);
  if (v === undefined) return null;
  if (v === null) return <main className="hoja"><p>{T.noExiste}</p><Link className="b" to="/salidas">{t.salidas.volver}</Link></main>;
  return <Vista {...v} recargar={cargar} />;
}

/** Compara un puerto con las otras veces que se ha subido. */
function comparar(p: PuertoSubido, otras: Salida[]) {
  let mejor: { seg: number; inicio: number } | null = null;
  for (const o of otras) for (const q of o.resumen.puertos) if (q.seg && mismoPuerto(p, q) && (!mejor || q.seg < mejor.seg)) mejor = { seg: q.seg, inicio: o.inicio };
  if (!mejor || !p.seg) return null;
  const dif = Math.round(p.seg - mejor.seg);
  return { bien: dif <= 0, texto: dif < 0 ? T.mejor(crono(-dif)) : dif === 0 ? T.igual : T.peor(crono(dif), fechaCorta(diaLocal(mejor.inicio))) };
}
function Zonas({ titulo, seg, nombres, limites, refe, unidad, nota }: { titulo: string; seg: number[]; nombres: string[]; limites: number[]; refe: number; unidad: string; nota: string }) {
  const total = seg.reduce((a, b) => a + b, 0), tope = Math.max(...seg);
  const rango = (i: number) => { const a = Math.ceil(refe * (limites[i - 1] ?? 0)), b = Math.ceil(refe * (limites[i] ?? 0)) - 1; return i === 0 ? `< ${b + 1} ${unidad}` : i === limites.length ? `≥ ${a} ${unidad}` : `${a}–${b} ${unidad}`; };
  return <section><h2>{titulo}</h2><ul className="zonas">{seg.map((s, i) => <li key={i}><span>{i + 1}. {nombres[i]}<small>{rango(i)}</small></span><b>{crono(s)}<small>{Math.round((s / total) * 100)} %</small></b><i style={{ ['--v' as string]: `${(s / tope) * 100}%` }} /></li>)}</ul><p className="ayuda">{nota}</p></section>;
}

function Vista({ s, d, otras, yo, dif, recargar }: Todo & { recargar: () => Promise<void> }) {
  const ir = useNavigate(), r = s.resumen, [cur, setCur] = useState<number | null>(null), [borrar, setBorrar] = useState(false), [nombre, setNombre] = useState<string | null>(null), [fallo, setFallo] = useState(false);
  const rec = useMemo(() => recorridoDe(d), [d]), enMin = useMemo(() => d.t.map((x) => x / 60), [d]);
  const conPerfil = !!rec?.r.ele.length, x = rec ? rec.km : enMin, principal = s.grabaciones.find((g) => g.id === s.principal)!;
  const ded = useMemo(() => deducir([s, ...otras], s.ejemplo), [s, otras]), usaYo = !s.ejemplo;
  const fcMax = (usaYo && yo.fcMax) || ded.fcMax, ftp = (usaYo && yo.ftp) || ded.aparato.ftp || ded.ftp, ftpDe = usaYo && yo.ftp ? 'perfil' : ded.aparato.ftp ? 'aparato' : 'estimado', peso = usaYo ? yo.peso : null;
  const zFc = useMemo(() => (fcMax && hay(r.fcMedia) ? tiempoEnZonas(porSegundo(d.t, d.fc), fcMax, LIMITES_FC) : null), [d, fcMax]);
  const zW = useMemo(() => (ftp && hay(r.wMedia) ? tiempoEnZonas(porSegundo(d.t, d.w), ftp, LIMITES_W) : null), [d, ftp]);
  const cg = ftp && hay(r.wNorm) ? carga(r.wNorm, ftp, r.marcha) : null, puertos = r.puertos.map((p) => ({ p, c: comparar(p, otras) }));

  const todas = useMemo(() => [s, ...otras], [s, otras]), wh0 = useWhoop(!s.ejemplo), cs = useMemo(() => cargas(todas, ftp, wh0), [todas, ftp, wh0]), est = cg ? null : cs.find((c) => c.t === s.inicio * 1000) ?? null;
  const wh = useWhoop(!s.ejemplo), we = entrenoDe(wh, s), wd = diaDe(wh, s);
  const frases: string[] = [];
  // Tope del arco: el 120 % del FTP. El corte, lo que suele hacer: la mediana de los 90 días de antes, con cinco salidas o más.
  const suele = useMemo(() => { if (!ftp) return null; const l = otras.filter((o) => o.resumen.wNorm > 0 && o.resumen.marcha >= 1800 && o.inicio < s.inicio && o.inicio > s.inicio - 90 * 86400).map((o) => o.resumen.wNorm / ftp).sort((a, b) => a - b); return l.length < 5 ? null : l[l.length >> 1]; }, [otras, s, ftp]);
  const arco: Arco | null = cg && { k: 'ftp', q: 'ftp', n: ftpDe === 'estimado' ? T.deFtpEst : T.deFtp, v: ent(cg.intensidad * 100), u: '%', de: T.ritmo[cg.intensidad < 0.7 ? 0 : cg.intensidad < 0.83 ? 1 : cg.intensidad < 0.95 ? 2 : 3], mas: suele === null ? [] : [T.sueles(`${ent(suele * 100)} %`)], f: cg.intensidad / 1.2, raya: suele === null ? undefined : suele / 1.2 };
  if (cg) { /* lo dice el arco */ } else if (zFc && usaYo && yo.fcMax) { const tot = zFc.reduce((a, b) => a + b, 0); frases.push(T.fuerte(`${ent(((zFc[3] + zFc[4]) / tot) * 100)} %`)); }
  if (derivaFiable(r)) frases.push(r.deriva >= 5 ? T.sube(pct(r.deriva)) : T.estable);
  if (hay(r.wNorm)) { const v = r.wNorm / r.wMedia; if (v > 1.2) frases.push(T.irregular); else if (v < 1.05) frases.push(T.parejo); }
  const falta = T.sensores.filter((_, i) => ![we?.med ?? r.fcMedia, r.wMedia, r.cadMedia].map(hay)[i]);
  if (falta.length && principal.formato === 'fit') frases.push(T.noGrabo(falta.length > 1 ? `${falta.slice(0, -1).join(', ')} ni ${falta[falta.length - 1]}` : falta[0], principal.marca ? `tu ${principal.marca}` : T.elAparato));
  else if (falta.includes(T.sensores[0]) && falta.includes(T.sensores[1])) frases.push(T.faltan);

  const ex = principal.extra ?? {}, uso = useMemo(() => (ex.marchas ? usoMarchas(d, ex.marchas) : null), [d, ex.marchas]);
  const mas: [string, string][] = ([
    [T.velMax, r.velMax >= 1 && `${km1(r.velMax)} km/h`], [T.wMax, hay(r.wMax) && `${ent(r.wMax)} W`], [T.bajada, ex.bajada !== undefined && `${ent(ex.bajada)} m`], [T.total, `${horasMin(r.total)} h`], [T.parado, r.total - r.marcha >= 60 && `${horasMin(r.total - r.marcha)} h`],
    [T.kcal, ex.kcal !== undefined && `${ent(ex.kcal)} kcal`], [T.temp, ex.tempMin !== undefined && T.deA(`${ent(ex.tempMin)}`, `${ent(ex.tempMax!)} °C`)], [T.bateria, !!ex.bateria && T.deA(`${ent(ex.bateria[0])}`, `${ent(ex.bateria[1])} %`)],
    [T.respiracion, ex.respiracion !== undefined && `${ent(ex.respiracion)} por minuto`], [T.pedal, ex.pedalDerecha !== undefined && `${ent(100 - ex.pedalDerecha)} % y ${ent(ex.pedalDerecha)} %`], [T.eficacia, ex.eficacia !== undefined && `${ent(ex.eficacia)} %`], [T.suavidad, ex.suavidad !== undefined && `${ent(ex.suavidad)} %`],
  ] as [string, string | false][]).filter((x): x is [string, string] => !!x[1]);

  const cambia = async (c: Partial<Salida>) => { try { await guardarSalida({ ...s, ...c }); await recargar(); setFallo(false); } catch { setFallo(true); } };
  const ficha = (g: Grabacion) => [g.dispositivo ?? g.marca ?? g.archivo, g.dispositivo && g.marca].filter(Boolean).reverse().join(' ');
  const trae = (g: Grabacion) => (['fc', 'w', 'cad', 'alt'] as const).filter((k) => g.tiene[k]).map((k) => T.cosas[k]).join(', ') || T.nada;
  const conPulso = s.grabaciones.filter((g) => g.tiene.fc);
  const gs = [
    { k: 'fc', titulo: T.gPulso, unidad: 'lpm', v: d.fc, m: r.fcMedia, cero: false }, { k: 'w', titulo: T.gVatios, unidad: 'W', v: d.w, m: r.wMedia, cero: true },
    { k: 'vel', titulo: T.gVel, unidad: 'km/h', v: d.vel, m: r.velMedia, cero: true }, { k: 'cad', titulo: T.gCad, unidad: 'rpm', v: d.cad, m: r.cadMedia, cero: true },
    { k: 'temp', titulo: T.gTemp, unidad: '°C', v: d.temp, m: r.tempMedia, cero: false },
  ].filter((g) => (g.k === 'temp' ? hay(media(g.v)) : media(g.v) > 0));

  return (
    <main className="evento">
      <header className="cab">
        <Link to="/salidas" className="atras">{t.salidas.volver}</Link>
        <p className="etiqueta">{fechaCorta(diaLocal(s.inicio))}</p><h1>{s.nombre}</h1>
        <p className="entradilla">{fechaLarga(diaLocal(s.inicio))}. {T.empieza(horaLocal(s.inicio))}. {s.ejemplo ? `${t.inicio.ejemplo}.` : principal.dispositivo || principal.marca ? `${T.con(ficha(principal))}.` : ''}</p>
        <dl className="datos">
          {r.distanciaKm >= 0.1 && <Dato n={T.distancia} v={km1(r.distanciaKm)} u="km" />}{rec && r.desnivel !== null && <Dato n={T.desnivel} v={ent(r.desnivel)} u="m" />}<Dato n={T.marcha} v={horasMin(r.marcha)} u="h" />{r.velMedia >= 1 && <Dato n={T.media} v={km1(r.velMedia)} u="km/h" />}
        </dl>
        {(hay(r.fcMedia) || hay(r.wMedia) || we?.med || est) && <dl className="datos segunda">
          {hay(r.fcMedia) && <Dato n={`${T.pulso}. ${T.pulsoMax(ent(r.fcMax))}`} v={ent(r.fcMedia)} u="lpm" />}
          {!hay(r.fcMedia) && we?.med && <Dato n={`${T.pulso} (WHOOP)${we.max ? `. ${T.pulsoMax(ent(we.max))}` : ''}`} v={ent(we.med)} u="lpm" />}
          {hay(r.wMedia) && <Dato n={T.vatios} v={ent(r.wMedia)} u="W" />}{hay(r.wNorm) && <Dato q="norm" n={T.norm} v={ent(r.wNorm)} u="W" />}{cg && <Dato q="carga" n={T.carga} v={ent(cg.carga)} />}{est && <Dato q="carga" n={est.pulso ? t.prep.cargaPulso : t.prep.cargaEst} v={ent(est.v)} />}{hay(r.wMedia) && <Dato q="kj" n={T.kj} v={ent(r.kj)} u="kJ" />}
        </dl>}
        {(arco || frases.length > 0) && <div className={arco ? 'con-arco' : undefined}>{arco && <Arcos l={[arco]} />}{frases.length > 0 && <ul className="frases">{frases.map((f) => <li key={f}>{f}</li>)}</ul>}</div>}
      </header>
      {fallo && <p className="error hueco" role="alert">{t.form.e.guardar}</p>}
      {!s.ejemplo && <NotaSalida s={s} />}
      {!s.ejemplo && <Preparacion s={s} d={d} ss={todas} cs={cs} yo={yo} w={wh} ftp={ftp} fcMax={fcMax} />}
      {wh && <SalidaWhoop w={wh} e={we} d={wd} inicio={s.inicio} />}
      <section className="banda" aria-label={T.graficas}>
        {conPerfil ? <Perfil r={rec!.r} puntos={[]} km={cur} onKm={setCur} onPunto={() => {}} /> : <p className="lectura"><span>{T.ayuda}</span></p>}
        <div className="graficas">{gs.map((g, i) => <Grafica key={g.k} titulo={g.titulo} unidad={g.unidad} x={x} v={g.v} media={g.m} desdeCero={g.cero} cur={cur} onCur={setCur} teclado={!conPerfil && i === 0} ejeX={i === gs.length - 1 ? (rec ? 'km' : T.min) : undefined} />)}</div>
      </section>
      <div className={`cuerpo${rec ? '' : ' solo'}`}>
        {rec && <div className="col-mapa"><Suspense fallback={<div className="mapa" />}><Mapa r={rec.r} puntos={SIN} km={cur} /></Suspense></div>}
        <div className="col-listas">
          {puertos.length > 0 && <section><h2>{T.puertos}</h2><ul className="puertos">{puertos.map(({ p, c }) => (
            <li key={p.iniKm}><button onClick={() => { setCur(p.finKm); document.querySelector('.banda')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }}>
              <span className="cat">{p.categoria ?? '–'}<span className="oculto">{p.categoria ? t.evento.categoria(p.categoria) : t.evento.sinCategoria}</span></span>
              <span className="r-txt"><b>{t.evento.tramo(km1(p.iniKm), km1(p.finKm))}</b><small>{km1(p.longitudKm)} km al {pct(p.pendienteMedia)}. {T.vam(ent(p.vam))}</small><small>{[hay(p.w) && `${ent(p.w)} W${peso ? ` (${km1(p.w / peso)} W/kg)` : ''}`, hay(p.fc) && `${ent(p.fc)} lpm`, hay(p.cad) && `${ent(p.cad)} rpm`].filter(Boolean).join(', ')}</small>{c && <small className={c.bien ? 'bien' : ''}>{c.texto}</small>}</span>
              <span className="r-hora"><b>{crono(p.seg)}</b></span></button></li>))}</ul><p className="ayuda">{t.evento.notaPuertos}</p></section>}
          {zW && <Zonas titulo={T.zonasW} seg={zW} nombres={T.nW} limites={LIMITES_W} refe={ftp!} unidad="W" nota={T.notaW(ent(ftp!), ftpDe)} />}
          {zFc && <Zonas titulo={T.zonasFc} seg={zFc} nombres={T.nFc} limites={LIMITES_FC} refe={fcMax!} unidad="lpm" nota={`${T.notaFc(ent(fcMax!), !(usaYo && yo.fcMax))} ${T.nota}`} />}
          {Object.keys(r.mejores).length > 0 && <section><h2>{T.mejores}</h2><table className="tabla"><thead><tr><th scope="col">{T.tiempo}</th><th scope="col">W</th>{peso && <th scope="col">W/kg</th>}<th scope="col">{T.deMarca}</th></tr></thead><tbody>
            {DURACIONES.filter((x) => r.mejores[x]).map((x) => { const m = r.mejores[x], ant = Math.max(0, ...otras.map((o) => o.resumen.mejores[x] ?? 0)), rec = m >= ant; return <tr key={x}><td>{T.dur(x)}</td><td>{ent(m)}</td>{peso && <td>{km1(m / peso)}</td>}<td>{rec ? <span className="marca">{ant > 0 ? T.record : T.primeraMarca}</span> : ent(ant)}</td></tr>; })}</tbody></table>{!peso && usaYo && <p className="ayuda">{T.notaPeso}</p>}</section>}
          {uso && uso.pinones.length > 0 && <section><h2>{T.cambio}</h2>{([[T.platos, uso.platos], [T.pinones, uso.pinones]] as const).map(([n, l]) => { const tot = l.reduce((a, b) => a + b.seg, 0), tope = Math.max(...l.map((q) => q.seg)); return <div key={n} className="marchas"><h3>{n}</h3><ul className="zonas">{l.map((q) => <li key={q.dientes}><span>{T.dientes(q.dientes)}</span><b>{crono(q.seg)}<small>{Math.round((q.seg / tot) * 100)} %</small></b><i style={{ ['--v' as string]: `${(q.seg / tope) * 100}%` }} /></li>)}</ul></div>; })}{ex.cambiosPinon !== undefined && <p className="ayuda">{T.cambios(ent(ex.cambiosPinon), ent(ex.cambiosPlato ?? 0))}</p>}</section>}
          <section><h2>{T.mas}</h2><table className="tabla sueltos"><tbody>{mas.map(([n, v]) => <tr key={n}><td>{n}</td><td>{v}</td></tr>)}</tbody></table></section>
          {!s.ejemplo && <section><h2>{T.fuentes}</h2><ul className="fuentes">{s.grabaciones.map((g) => <li key={g.id}><b>{ficha(g)}</b><small>{T.trae}: {trae(g)}</small><small>{g.formato.toUpperCase()}, {duracion(g.duracion)}</small>{s.grabaciones.length > 1 && g.id === s.pulso && g.tiene.fc && <small className="bien">{T.deAqui}</small>}</li>)}</ul>
            {s.grabaciones.length > 1 && <label className="campo">{T.fuentePral}<select value={s.principal} onChange={(e) => cambia({ principal: e.target.value, pulso: s.pulso === s.principal && s.grabaciones.find((g) => g.id === e.target.value)!.tiene.fc ? e.target.value : s.pulso, elegida: true })}>{s.grabaciones.map((g) => <option key={g.id} value={g.id}>{ficha(g)} ({g.formato.toUpperCase()})</option>)}</select></label>}
            {conPulso.length > 1 && <label className="campo">{T.fuentePulso}<select value={s.pulso} onChange={(e) => cambia({ pulso: e.target.value, elegida: true })}>{conPulso.map((g) => <option key={g.id} value={g.id}>{ficha(g)} ({g.formato.toUpperCase()})</option>)}</select></label>}
            {dif !== null && <p className="ayuda">{T.diferencia(km1(dif))}</p>}<p className="ayuda">{T.notaFuentes}</p></section>}
          <section className="mas"><button className="b sec" onClick={() => setNombre(s.nombre)}>{T.renombrar}</button><button className="b texto peligro" onClick={() => setBorrar(true)}>{t.comun.borrar}</button></section>
        </div>
      </div>
      {nombre !== null && <Dialogo titulo={T.renombrar} onCerrar={() => setNombre(null)}><form onSubmit={async (e) => { e.preventDefault(); if (nombre.trim()) await cambia({ nombre: nombre.trim() }); setNombre(null); }}><label className="campo">{T.nombre}<input value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} /></label><div className="acciones"><button type="button" className="b sec" onClick={() => setNombre(null)}>{t.comun.cancelar}</button><button className="b">{t.comun.guardar}</button></div></form></Dialogo>}
      {borrar && <Dialogo titulo={T.borrar(s.nombre)} onCerrar={() => setBorrar(false)}><p>{T.borrarTexto}</p><div className="acciones"><button className="b sec" onClick={() => setBorrar(false)}>{t.comun.cancelar}</button><button className="b rojo" onClick={async () => { await borrarSalida(s); ir('/salidas', { replace: true }); }}>{t.comun.borrar}</button></div></Dialogo>}
    </main>
  );
}
const SIN: never[] = [];
