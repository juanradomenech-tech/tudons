import { useState } from 'react';
import { t } from '../i18n/es';
import { crearCopia, recuperarCopia } from '../lib/copia';
const T = t.copia;
export function Copias({ alRecuperar }: { alRecuperar: () => void }) {
  const [dice, setDice] = useState(''), [e, setE] = useState(''), [ocupa, setOcupa] = useState(false);
  const haz = async (f: () => Promise<string>, falla: string) => { setOcupa(true); setE(''); setDice(''); try { setDice(await f()); } catch (x) { if ((x as Error)?.name !== 'AbortError') setE(falla); } setOcupa(false); };
  const guardar = () => haz(async () => {
    const { archivo, n } = await crearCopia(); if (!n.eventos && !n.salidas) return T.nada;
    // En el móvil, el menú de compartir permite guardarla en Archivos o enviarla a otro dispositivo.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [archivo] })) await navigator.share({ files: [archivo] });
    else { const u = URL.createObjectURL(archivo), a = document.createElement('a'); a.href = u; a.download = archivo.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60_000); }
    return T.guardada(n.eventos, n.salidas);
  }, T.eGuardar);
  const recuperar = (f?: File) => { if (f) haz(async () => { const n = await recuperarCopia(f); alRecuperar(); return n.eventos || n.salidas ? T.recuperada(n.eventos, n.salidas) : T.yaEstaba; }, T.eRecuperar); };
  return <section className="cuenta"><h2>{T.titulo}</h2><p>{T.texto}</p><div className="acciones izq"><button className="b sec" disabled={ocupa} onClick={guardar}>{T.guardar}</button><label className="b sec">{T.recuperar}<input type="file" className="oculto" disabled={ocupa} onChange={(x) => { recuperar(x.target.files?.[0]); x.target.value = ''; }} /></label></div>{e && <p className="error" role="alert">{e}</p>}<p role="status">{dice}</p></section>;
}
