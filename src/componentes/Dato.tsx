import type { ReactNode } from 'react';
import { Que } from './Duda';
/** `q`: palabra del glosario que se explica con un «?». */
export const Dato = ({ n, v, u, ancho, q }: { n: string; v: ReactNode; u?: string; ancho?: boolean; q?: string }) => <div className={ancho ? 'ancho' : undefined}><dt>{n}{q && <Que k={q} />}</dt><dd>{v}{u && <small>{u}</small>}</dd></div>;
