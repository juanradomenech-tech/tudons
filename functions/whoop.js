/** Conecta WHOOP con permiso de cada persona y trae recuperación, sueño, esfuerzo y entrenos. API v2: developer.whoop.com */
const RAIZ = 'https://api.prod.whoop.com', API = `${RAIZ}/developer/v2`, DIA = 864e5;
export const VUELTA = 'https://tudons.juanradomenech.com/';
const PERMISOS = 'offline read:recovery read:cycles read:sleep read:workout';

export class ErrorWhoop extends Error { constructor(codigo) { super(codigo); this.codigo = codigo; } }
export const direccion = (id, estado) => `${RAIZ}/oauth/oauth2/auth?${new URLSearchParams({ response_type: 'code', client_id: id, redirect_uri: VUELTA, scope: PERMISOS, state: estado })}`;

async function pideClaves(ctx, campos) {
  const r = await ctx.pedir(`${RAIZ}/oauth/oauth2/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: ctx.id, client_secret: ctx.secreto, ...campos }).toString() });
  if (!r.ok) throw new ErrorWhoop(r.status === 429 ? 'limite' : r.status >= 500 ? 'whoop' : 'permiso');
  const j = await r.json(); if (!j.access_token || !j.refresh_token) throw new ErrorWhoop('permiso');
  // La clave de renovación cambia en cada uso: se guarda antes de seguir.
  const c = { a: j.access_token, r: j.refresh_token, exp: ctx.ahora() + (j.expires_in ?? 3600) * 1000 };
  await ctx.poner({ [`servidor/whoop/${ctx.uid}`]: c }); return c;
}
const base = (o) => ({ ahora: Date.now, espera: (ms) => new Promise((r) => setTimeout(r, ms)), ...o });

export async function terminar(o, codigo) { const ctx = base(o); await pideClaves(ctx, { grant_type: 'authorization_code', code: codigo, redirect_uri: VUELTA }); await ctx.poner({ [`whoop/${ctx.uid}`]: null }); return traerWhoop(o, 30); }

export async function desconectar(o) {
  const ctx = base(o);
  try { let c = await ctx.leer(`servidor/whoop/${ctx.uid}`); if (c && c.exp < ctx.ahora() + 60_000) c = await pideClaves(ctx, { grant_type: 'refresh_token', refresh_token: c.r, scope: 'offline' }); if (c) await ctx.pedir(`${API}/user/access`, { method: 'DELETE', headers: { Authorization: `Bearer ${c.a}` } }); } catch { /* aunque WHOOP no responda, aquí se borra todo */ }
  await ctx.poner({ [`servidor/whoop/${ctx.uid}`]: null, [`whoop/${ctx.uid}`]: null });
}

const ms = (x) => { const v = Date.parse(x ?? ''); return Number.isFinite(v) ? v : null; };
const min = (x) => Math.round((x ?? 0) / 60_000);
/** Quita los huecos: la base de datos no admite undefined. */
const limpio = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null));
export const deCiclo = (x) => limpio({ ini: ms(x.start), fin: ms(x.end), esf: x.score?.strain });
export const deRecuperacion = (x) => (x.score ? limpio({ p: x.score.recovery_score, rep: x.score.resting_heart_rate, vfc: x.score.hrv_rmssd_milli, o2: x.score.spo2_percentage, piel: x.score.skin_temp_celsius, cal: x.score.user_calibrating || undefined }) : null);
export const deSueno = (x) => { const e = x.score?.stage_summary; return e ? limpio({ ini: ms(x.start), fin: ms(x.end), dur: min(e.total_light_sleep_time_milli) + min(e.total_slow_wave_sleep_time_milli) + min(e.total_rem_sleep_time_milli), prof: min(e.total_slow_wave_sleep_time_milli), rem: min(e.total_rem_sleep_time_milli), rend: x.score.sleep_performance_percentage }) : null; };
export const deEntreno = (x) => { const s = x.score ?? {}, z = s.zone_durations; return limpio({ ini: ms(x.start), fin: ms(x.end), dep: String(x.sport_name ?? '').slice(0, 40), esf: s.strain, med: s.average_heart_rate, max: s.max_heart_rate, z: z && ['zero', 'one', 'two', 'three', 'four', 'five'].map((k) => Math.round((z[`zone_${k}_milli`] ?? 0) / 1000)) }); };

/** Un año la primera vez; después, la última semana, porque WHOOP corrige datos ya enviados. */
export async function traerWhoop(o, dias) {
  const ctx = base(o), raiz = `whoop/${ctx.uid}`, antes = (await ctx.leer(`${raiz}/estado`)) ?? {}, res = { ciclos: 0, entrenos: 0, completo: antes.completo === true };
  const cierra = async (error) => { await ctx.poner({ [`${raiz}/estado`]: { ultima: ctx.ahora(), error: error ?? null, completo: res.completo } }); return { ...res, error: error ?? null }; };
  try {
    let c = await ctx.leer(`servidor/whoop/${ctx.uid}`); if (!c) throw new ErrorWhoop('permiso');
    if (c.exp < ctx.ahora() + 300_000) c = await pideClaves(ctx, { grant_type: 'refresh_token', refresh_token: c.r, scope: 'offline' });
    const desde = ctx.ahora() - (dias ?? (res.completo ? 7 : 365)) * DIA;
    const todo = async (ruta) => { const l = []; let sig; do {
      const r = await ctx.pedir(`${API}/${ruta}?${new URLSearchParams({ limit: '25', start: new Date(desde).toISOString(), ...(sig ? { nextToken: sig } : {}) })}`, { headers: { Authorization: `Bearer ${c.a}` } });
      if (!r.ok) throw new ErrorWhoop(r.status === 401 || r.status === 403 ? 'permiso' : r.status === 429 ? 'limite' : 'whoop');
      const j = await r.json(); l.push(...(j.records ?? [])); sig = j.next_token; await ctx.espera(700); // máximo, 100 consultas por minuto
    } while (sig && l.length < 3000); return l; };
    const ciclos = await todo('cycle'), rec = await todo('recovery'), sue = await todo('activity/sleep'), ent = await todo('activity/workout'), son = new Set(ciclos.map((x) => String(x.id))), sube = {};
    for (const x of ciclos) { sube[`${raiz}/dias/${x.id}/c`] = deCiclo(x); res.ciclos++; }
    for (const x of rec) if (son.has(String(x.cycle_id))) sube[`${raiz}/dias/${x.cycle_id}/r`] = deRecuperacion(x);
    for (const x of sue) if (!x.nap && son.has(String(x.cycle_id))) sube[`${raiz}/dias/${x.cycle_id}/s`] = deSueno(x);
    const vistos = new Set(); for (const x of ent) if (/^[\w-]{1,64}$/.test(String(x.id))) { vistos.add(String(x.id)); sube[`${raiz}/entrenos/${x.id}`] = deEntreno(x); res.entrenos++; }
    // Lo que se ha borrado en WHOOP también desaparece aquí.
    for (const [id, x] of Object.entries((await ctx.leer(`${raiz}/entrenos`)) ?? {})) if (x.ini > desde + DIA && !vistos.has(id)) sube[`${raiz}/entrenos/${id}`] = null;
    if (Object.keys(sube).length) await ctx.poner(sube);
    if (dias === undefined) res.completo = true;
    return cierra();
  } catch (e) { return cierra(e instanceof ErrorWhoop ? e.codigo : 'otro'); }
}
