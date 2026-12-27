/**
 * Trae de Garmin Connect las salidas en bici que falten, con su archivo FIT original.
 * Direcciones según el cliente oficial: github.com/garmin/connect-personal-api-python
 */
const BASE = 'https://personal.connectapi.garmin.com';
const POR_PAGINA = 50, MAX_BYTES = 6e6, MAX_SALIDAS = 2500;

export class ErrorGarmin extends Error { constructor(codigo) { super(codigo); this.codigo = codigo; } }
const comprobar = (r) => { if (r.ok) return r; throw new ErrorGarmin(r.status === 401 || r.status === 403 ? 'clave' : r.status === 429 ? 'limite' : 'garmin'); };

export const esBici = (a) => { const t = a.activityType; if (!t) return true; const k = typeof t === 'string' ? t : t.typeKey ?? ''; return t.parentTypeId === 2 || /bik|cycl|bmx/i.test(k); };
/** «2026-12-27 08:01:02» en hora UTC → milisegundos. */
export const inicioDe = (a) => { const v = Date.parse(`${String(a.startTimeGMT ?? '').replace(' ', 'T').replace(/(\.\d+)?Z?$/, '')}Z`); return Number.isFinite(v) ? v : null; };

export async function traer({ clave, uid, leer, poner, pedir, ahora = Date.now, espera = (ms) => new Promise((r) => setTimeout(r, ms)), maxPorVez = 120, maxMs = 420_000 }) {
  const t0 = ahora(), raiz = `garmin/${uid}`, res = { nuevas: 0, saltadas: 0, completo: false };
  const cierra = async (error) => { await poner({ [`${raiz}/estado`]: { ultima: ahora(), error: error ?? null, completo: res.completo } }); return { ...res, error: error ?? null }; };
  try {
    const token = (await (comprobar(await pedir(`${BASE}/personalapitoken-service/personal-api/personal-api-key/token`, { method: 'POST', headers: { Accept: '*/*', Authorization: `ApiKey ${clave}` } }))).text()).trim();
    const get = async (ruta, accept) => comprobar(await pedir(BASE + ruta, { headers: { Accept: accept, Authorization: `Bearer ${token}` } }));
    const tengo = { ...((await leer(`${raiz}/salidas`)) ?? {}) }, antes = (await leer(`${raiz}/estado`)) ?? {}, vistas = new Set();
    res.completo = antes.completo === true;
    for (let start = 0; ; start += POR_PAGINA) {
      const j = await (await get(`/activitylist-service/activities/search/activities?start=${start}&limit=${POR_PAGINA}`, 'application/json')).json(), l = Array.isArray(j) ? j : j?.activities ?? j?.activityList ?? [];
      const nuevas = l.filter((a) => /^\d+$/.test(String(a.activityId)) && !tengo[a.activityId] && !vistas.has(String(a.activityId)));
      l.forEach((a) => vistas.add(String(a.activityId)));
      for (const a of nuevas) {
        if (!esBici(a)) continue;
        if (res.nuevas + res.saltadas >= maxPorVez || ahora() - t0 > maxMs) return cierra();
        if (Object.keys(tengo).length >= MAX_SALIDAS) { res.completo = true; return cierra(); }
        const id = String(a.activityId), inicio = inicioDe(a); let b = null;
        try { b = Buffer.from(await (await get(`/download-service/files/activity/${id}`, 'application/zip, application/x-zip-compressed, application/octet-stream')).arrayBuffer()); }
        catch (e) { if (e.codigo !== 'garmin') throw e; } // una actividad sin archivo no frena las demás
        const vale = b && b.length > 0 && b.length <= MAX_BYTES, ficha = { nombre: String(a.activityName ?? '').slice(0, 80), inicio, fit: !!vale };
        await poner({ [`${raiz}/salidas/${id}`]: ficha, ...(vale ? { [`garminFit/${uid}/${id}`]: b.toString('base64') } : {}) });
        tengo[id] = ficha; if (vale) res.nuevas++; else res.saltadas++;
        await espera(400);
      }
      if (l.length < POR_PAGINA) { res.completo = true; return cierra(); }
      // Con el historial ya traído, basta con mirar hasta la primera página sin novedades.
      if (res.completo && nuevas.filter(esBici).length === 0) return cierra();
      if (ahora() - t0 > maxMs) return cierra();
    }
  } catch (e) { return cierra(e instanceof ErrorGarmin ? e.codigo : 'otro'); }
}
