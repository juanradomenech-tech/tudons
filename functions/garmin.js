/**
 * Trae de Garmin Connect las salidas en bici que falten, con su archivo FIT original.
 * Direcciones según el cliente oficial: github.com/garmin/connect-personal-api-python
 */
const BASE = 'https://personal.connectapi.garmin.com';
const POR_PAGINA = 50, MAX_BYTES = 6e6, MAX_SALIDAS = 6000;

export class ErrorGarmin extends Error { constructor(codigo) { super(codigo); this.codigo = codigo; } }
const comprobar = (r) => { if (r.ok) return r; throw new ErrorGarmin(r.status === 401 || r.status === 403 ? 'clave' : r.status === 429 ? 'limite' : 'garmin'); };

export const esBici = (a) => { const t = a.activityType; if (!t) return true; const k = typeof t === 'string' ? t : t.typeKey ?? ''; return t.parentTypeId === 2 || /bik|cycl|bmx/i.test(k); };
/** «2026-12-27 08:01:02» en hora UTC → milisegundos. */
export const inicioDe = (a) => { const v = Date.parse(`${String(a.startTimeGMT ?? '').replace(' ', 'T').replace(/(\.\d+)?Z?$/, '')}Z`); return Number.isFinite(v) ? v : null; };

/** Un fallo suelto de Garmin no descarta una salida: se intenta tres veces, en consultas distintas. */
const INTENTOS = 3;
export async function traer({ clave, uid, leer, poner, pedir, ahora = Date.now, espera = (ms) => new Promise((r) => setTimeout(r, ms)), maxPorVez = 400, maxMs = 420_000 }) {
  const t0 = ahora(), raiz = `garmin/${uid}`, res = { nuevas: 0, saltadas: 0, total: null, completo: false };
  const cierra = async (error) => { await poner({ [`${raiz}/estado`]: { ultima: ahora(), error: error ?? null, completo: res.completo, total: res.total } }); return { ...res, error: error ?? null }; };
  try {
    const antes = (await leer(`${raiz}/estado`)) ?? {}; res.completo = antes.completo === true; res.total = antes.total ?? null;
    const token = (await (comprobar(await pedir(`${BASE}/personalapitoken-service/personal-api/personal-api-key/token`, { method: 'POST', headers: { Accept: '*/*', Authorization: `ApiKey ${clave}` } }))).text()).trim();
    const get = async (ruta, accept) => comprobar(await pedir(BASE + ruta, { headers: { Accept: accept, Authorization: `Bearer ${token}` } }));
    const tengo = { ...((await leer(`${raiz}/salidas`)) ?? {}) }, falta = (id) => !tengo[id] || (tengo[id].fit === false && (tengo[id].int ?? 1) < INTENTOS);
    // Primero, la lista: entera hasta tener el historial; después, hasta la primera página sin novedades.
    const lista = new Map(), entera = !res.completo || antes.total === undefined;
    for (let start = 0; ; start += POR_PAGINA) {
      const j = await (await get(`/activitylist-service/activities/search/activities?start=${start}&limit=${POR_PAGINA}`, 'application/json')).json(), l = Array.isArray(j) ? j : j?.activities ?? j?.activityList ?? [], antesDe = lista.size;
      for (const a of l) if (/^\d+$/.test(String(a.activityId)) && esBici(a)) lista.set(String(a.activityId), a);
      if (l.length < POR_PAGINA || (!entera && ![...lista.keys()].slice(antesDe).some((id) => !tengo[id]))) break;
      if (ahora() - t0 > maxMs) return cierra();
      await espera(200);
    }
    res.total = entera ? lista.size : new Set([...Object.keys(tengo), ...lista.keys()]).size;
    await poner({ [`${raiz}/estado/total`]: res.total });
    const pendientes = [...lista.keys()].filter(falta); for (const id of Object.keys(tengo)) if (falta(id) && !lista.has(id)) pendientes.push(id);
    for (const id of pendientes) {
      if (res.nuevas + res.saltadas >= maxPorVez || ahora() - t0 > maxMs) { res.completo = false; return cierra(); }
      if (Object.keys(tengo).length >= MAX_SALIDAS && !tengo[id]) return cierra('tope');
      const a = lista.get(id), v = tengo[id]; let b = null;
      try { b = Buffer.from(await (await get(`/download-service/files/activity/${id}`, 'application/zip, application/x-zip-compressed, application/octet-stream')).arrayBuffer()); }
      catch (e) { if (e.codigo !== 'garmin') { res.completo = false; throw e; } } // una actividad sin archivo no frena las demás
      const vale = b && b.length > 0 && b.length <= MAX_BYTES, ficha = { nombre: a ? String(a.activityName ?? '').slice(0, 80) : v.nombre, inicio: (a ? inicioDe(a) : v.inicio) ?? null, fit: !!vale, ...(vale ? {} : { int: (v?.int ?? (v ? 1 : 0)) + 1 }) };
      await poner({ [`${raiz}/salidas/${id}`]: ficha, ...(vale ? { [`garminFit/${uid}/${id}`]: b.toString('base64') } : {}) });
      tengo[id] = ficha; if (vale) res.nuevas++; else res.saltadas++;
      await espera(400);
    }
    res.completo = true; return cierra();
  } catch (e) { return cierra(e instanceof ErrorGarmin ? e.codigo : 'otro'); }
}
