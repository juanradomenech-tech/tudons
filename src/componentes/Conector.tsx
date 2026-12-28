import type { ReactNode, Ref } from 'react';
/** Una fila de Conectores: qué es, cómo está y qué se puede hacer. */
export const Conector = ({ nombre, estado, bien, txt, children, r }: { nombre: string; estado?: string; bien?: boolean; txt?: string; children?: ReactNode; r?: Ref<HTMLLIElement> }) =>
  <li className="conector" ref={r}><h2>{nombre}</h2>{estado && <p className={bien ? 'c-bien' : 'c-mal'} role="status">{estado}</p>}{txt && <p>{txt}</p>}{children && <div className="acciones izq">{children}</div>}</li>;
