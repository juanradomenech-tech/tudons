import { useEffect, useState, type FormEvent } from 'react';
import type { Ciclista } from '@tudons/core';
import { t } from '../i18n/es';
import { aNumero, ent } from '../lib/formato';
import { deducir, guardarCiclista, leerCiclista, leerSalidas } from '../lib/salidas';

const LIM = { peso: [30, 200], fcMax: [120, 230], ftp: [50, 600] } as const;
type K = keyof typeof LIM;
export function Perfil() {
  const [f, setF] = useState<Record<K, string> | null>(null), [e, setE] = useState<Partial<Record<K | 'guardar', string>>>({}), [ok, setOk] = useState(false), [d, setD] = useState<{ fcMax: number | null; ftp: number | null }>({ fcMax: null, ftp: null });
  useEffect(() => { document.title = `${t.perfil.titulo} · ${t.app}`; const s = (x: number | null) => (x === null ? '' : String(x).replace('.', ',')); leerCiclista().then((c) => setF({ peso: s(c.peso), fcMax: s(c.fcMax), ftp: s(c.ftp) }), () => setF({ peso: '', fcMax: '', ftp: '' })); leerSalidas().then((x) => setD(deducir(x)), () => {}); }, []);
  if (!f) return null;
  const pon = (k: K, v: string) => { setF({ ...f, [k]: v }); setE((x) => ({ ...x, [k]: undefined })); setOk(false); };
  const enviar = async (x: FormEvent) => {
    x.preventDefault(); const c = {} as Ciclista, err: typeof e = {};
    for (const k of Object.keys(LIM) as K[]) { const v = f[k].trim() ? aNumero(f[k]) : null; if (v !== null && !(v >= LIM[k][0] && v <= LIM[k][1])) err[k] = t.perfil.e[k]; c[k] = v; }
    setE(err); const p = Object.keys(err)[0]; if (p) { document.getElementById(`p-${p}`)?.focus(); return; }
    try { await guardarCiclista(c); setOk(true); } catch { setE({ guardar: t.perfil.e.guardar }); }
  };
  const campo = (k: K, ayuda?: string) => { const v = k === 'peso' ? null : d[k]; return (
    <div className="campo"><label htmlFor={`p-${k}`}>{t.perfil[k]}</label><input id={`p-${k}`} inputMode="decimal" maxLength={5} value={f[k]} onChange={(x) => pon(k, x.target.value)} aria-invalid={!!e[k]} aria-describedby={`pe-${k}`} />
      {e[k] ? <span className="error" id={`pe-${k}`} role="alert">{e[k]}</span> : ayuda && <span className="ayuda" id={`pe-${k}`}>{ayuda}</span>}
      {v !== null && String(v) !== f[k] && <span className="sugerencia">{k === 'ftp' ? t.perfil.estimado(ent(v)) : t.perfil.visto(ent(v))}<button type="button" onClick={() => pon(k, String(v))}>{t.perfil.usar}</button></span>}</div>); };
  return (
    <main className="hoja estrecha"><h1>{t.perfil.titulo}</h1><p className="entradilla">{t.perfil.intro} {t.perfil.privado}</p>
      <form onSubmit={enviar} noValidate>{campo('peso')}{campo('fcMax')}{campo('ftp', t.perfil.ayudaFtp)}
        {e.guardar && <span className="error" role="alert">{e.guardar}</span>}
        <div className="acciones"><span role="status">{ok && t.perfil.guardado}</span><button className="b">{t.comun.guardar}</button></div></form>
    </main>);
}
