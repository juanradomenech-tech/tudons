import { useEffect, useRef, type ReactNode } from 'react';
export function Dialogo({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return <dialog ref={ref} aria-labelledby="dlg" onCancel={(e) => { e.preventDefault(); onCerrar(); }} onPointerDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}><div className="dlg"><h2 id="dlg">{titulo}</h2>{children}</div></dialog>;
}
