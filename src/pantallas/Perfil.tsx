import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Ciclista } from '@tudons/core';
import { alLlegar } from '../lib/cambios';
import { Copias } from '../componentes/Copias';
import { Cuenta } from '../componentes/Cuenta';
import { MedidasWhoop } from '../componentes/MedidasWhoop';
import { Que } from '../componentes/Duda';
import { Suscripcion } from '../componentes/Suscripcion';
import { Amigos } from '../componentes/Amigos';
import { HAY_NUBE } from '../lib/nube';
import { t } from '../i18n/es';
import { aNumero, ent } from '../lib/formato';
import { AvisoNoche } from '../componentes/AvisoNoche';
import { Aspecto } from '../componentes/Aspecto';
import { deducir, guardarCiclista, leerCiclista, leerSalidas } from '../lib/salidas';

const LIM = { peso: [30, 200], fcMax: [120, 230], ftp: [50, 600] } as const;
type K = keyof typeof LIM;
export function Perfil() {
  const [f, setF] = useState<Record<K, string> | null>(null), [e, setE] = useState<Partial<Record<K | 'guardar', string>>>({}), [ok, setOk] = useState(false), [d, setD] = useState<ReturnType<typeof deducir>>({ fcMax: null, ftp: null, aparato: { ftp: null, fcMax: null, peso: null } });
  const sucio = useRef(false);
  const cargar = () => { const s = (x: number | null) => (x === null ? '' : String(x).replace('.', ',')); leerCiclista().then((c) => setF({ peso: s(c.peso), fcMax: s(c.fcMax), ftp: s(c.ftp) }), () => setF({ peso: '', fcMax: '', ftp: '' })); leerSalidas().then((x) => setD(deducir(x)), () => {}); };
  useEffect(() => { document.title = `${t.perfil.titulo} · ${t.app}`; cargar(); return alLlegar(() => { if (!sucio.current) cargar(); }); }, []);
  if (!f) return null;
  const pon = (k: K, v: string) => { sucio.current = true; setF({ ...f, [k]: v }); setE((x) => ({ ...x, [k]: undefined })); setOk(false); };
  const enviar = async (x: FormEvent) => {
    x.preventDefault(); const c = {} as Ciclista, err: typeof e = {};
    for (const k of Object.keys(LIM) as K[]) { const v = f[k].trim() ? aNumero(f[k]) : null; if (v !== null && !(v >= LIM[k][0] && v <= LIM[k][1])) err[k] = t.perfil.e[k]; c[k] = v; }
    setE(err); const p = Object.keys(err)[0]; if (p) { document.getElementById(`p-${p}`)?.focus(); return; }
    try { const { pico, tests, come, tension } = await leerCiclista(); await guardarCiclista({ ...c, ...(pico !== undefined ? { pico } : {}), ...(tests ? { tests } : {}), ...(come ? { come } : {}), ...(tension ? { tension } : {}) }); sucio.current = false; setOk(true); } catch { setE({ guardar: t.perfil.e.guardar }); }
  };
  const campo = (k: K, ayuda?: string) => { const sug: [string, number][] = []; const u = { peso: 'kg', fcMax: 'lpm', ftp: 'W' }[k], a = d.aparato[k], v = k === 'peso' ? null : d[k], tx = (x: number) => String(x).replace('.', ',');
    if (a !== null) sug.push([t.perfil.aparato(`${tx(a)} ${u}`), a]); if (v !== null && v !== a) sug.push([k === 'ftp' ? t.perfil.estimado(ent(v)) : t.perfil.visto(ent(v)), v]); return (
    <div className="campo"><span className="con-q"><label htmlFor={`p-${k}`}>{t.perfil[k]}</label>{k === 'ftp' && <Que k="ftp" />}</span><input id={`p-${k}`} inputMode="decimal" maxLength={5} value={f[k]} onChange={(x) => pon(k, x.target.value)} aria-invalid={!!e[k]} aria-describedby={`pe-${k}`} />
      {e[k] ? <span className="error" id={`pe-${k}`} role="alert">{e[k]}</span> : ayuda && <span className="ayuda" id={`pe-${k}`}>{ayuda}</span>}
      {sug.filter(([, x]) => tx(x) !== f[k]).map(([s, x]) => <span className="sugerencia" key={s}>{s}<button type="button" onClick={() => pon(k, tx(x))}>{t.perfil.usar}</button></span>)}</div>); };
  return (
    <main className="hoja estrecha"><h1>{t.perfil.titulo}</h1><p className="entradilla">{t.perfil.intro}</p>
      <form onSubmit={enviar} noValidate>{campo('peso')}{campo('fcMax')}{campo('ftp', t.perfil.ayudaFtp)}
        {e.guardar && <span className="error" role="alert">{e.guardar}</span>}
        <div className="acciones"><span role="status">{ok && t.perfil.guardado}</span><button className="b">{t.comun.guardar}</button></div></form>
      <Aspecto /><AvisoNoche />
      {HAY_NUBE && <><MedidasWhoop /><Suscripcion /><Amigos /><Cuenta /></>}
      <Copias alRecuperar={cargar} />
    </main>);
}
