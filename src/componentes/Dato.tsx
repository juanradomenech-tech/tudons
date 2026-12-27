import type { ReactNode } from 'react';
export const Dato = ({ n, v, u, ancho }: { n: string; v: ReactNode; u?: string; ancho?: boolean }) => <div className={ancho ? 'ancho' : undefined}><dt>{n}</dt><dd>{v}{u && <small>{u}</small>}</dd></div>;
