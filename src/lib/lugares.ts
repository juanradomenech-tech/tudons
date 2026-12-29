import { consultaLugares, lugaresDe, retipar, type Lugar, type NodoOsm, type PuntoRecorrido, type Recorrido } from '@tudons/core';
/** Servidores públicos de OpenStreetMap. Solo se consultan cuando la persona lo pide. */
const SITIOS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
export async function buscarLugares(r: Recorrido, puestos: PuntoRecorrido[]): Promise<{ l: Lugar[]; puestos: PuntoRecorrido[] | null }> {
  const body = new URLSearchParams({ data: consultaLugares(r) }); let fallo: unknown;
  for (const s of SITIOS) {
    const c = new AbortController(), h = setTimeout(() => c.abort(), 20_000);
    try { const q = await fetch(s, { method: 'POST', body, signal: c.signal }); if (!q.ok) throw new Error(String(q.status)); const j = (await q.json()) as { elements?: NodoOsm[]; remark?: string }; if (!j.elements?.length && j.remark) throw new Error(j.remark); const n = j.elements ?? []; return { l: lugaresDe(r, n, puestos), puestos: retipar(r, n, puestos) }; } catch (e) { fallo = e; } finally { clearTimeout(h); }
  }
  throw fallo;
}
