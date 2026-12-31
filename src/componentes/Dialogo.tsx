import { useEffect, useRef, type ReactNode, type TouchEvent } from 'react';
export function Dialogo({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null), toque = useRef<{ x: number; y: number; b: HTMLButtonElement } | null>(null);
  // El foco va al diálogo, no al primer campo: si no, el iPhone lo deja escribiendo sin que nadie lo haya pedido.
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); if (matchMedia('(pointer: coarse)').matches) d.focus({ preventScroll: true }); return () => d.close(); }, []);
  // Safari del iPhone quita el foco al campo en cuanto se toca un botón: se va el teclado, el diálogo baja y el toque se pierde. Aquí el botón responde al levantar el dedo.
  const baja = (e: TouchEvent) => { const b = (e.target as Element).closest('button'), t = e.touches[0]; toque.current = b && !b.disabled && e.touches.length === 1 ? { x: t.clientX, y: t.clientY, b } : null; };
  const sube = (e: TouchEvent) => { const q = toque.current, t = e.changedTouches[0]; toque.current = null; if (!q || Math.hypot(t.clientX - q.x, t.clientY - q.y) > 12 || !e.cancelable) return; e.preventDefault(); q.b.click(); };
  return <dialog ref={ref} tabIndex={-1} aria-labelledby="dlg" onCancel={(e) => { e.preventDefault(); onCerrar(); }} onTouchStart={baja} onTouchEnd={sube} onTouchCancel={() => { toque.current = null; }} onPointerDown={(e) => { if (e.target === e.currentTarget) onCerrar(); }}><div className="dlg"><h2 id="dlg">{titulo}</h2>{children}</div></dialog>;
}
