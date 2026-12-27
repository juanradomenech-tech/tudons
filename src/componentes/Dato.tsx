import type { ReactNode } from 'react';
export const Dato = ({ n, v, u }: { n: string; v: ReactNode; u?: string }) => <div><dt>{n}</dt><dd>{v}{u && <small>{u}</small>}</dd></div>;
