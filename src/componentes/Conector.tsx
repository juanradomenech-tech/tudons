import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import { useSearchParams } from 'react-router-dom';
/** Una fila de Conectores: qué es, cómo está y qué se puede hacer. Con `?ver=` en la dirección, se va a la suya y queda marcada. */
export function Conector({ id, nombre, estado, bien, txt, children, r }: { id?: string; nombre: string; estado?: string; bien?: boolean; txt?: string; children?: ReactNode; r?: Ref<HTMLLIElement> }) {
  const ver = useSearchParams()[0].get('ver'), es = !!id && ver === id, h = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (!es) return; const x = setTimeout(() => h.current?.parentElement?.scrollIntoView({ block: 'center' }), 250); return () => clearTimeout(x); }, [es]);
  return <li className="conector" ref={r} data-ver={es || undefined}><h2 ref={h}>{nombre}</h2>{estado && <p className={bien ? 'c-bien' : 'c-mal'} role="status">{estado}</p>}{txt && <p>{txt}</p>}{children && <div className="acciones izq">{children}</div>}</li>;
}
