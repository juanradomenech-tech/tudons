import { ErrorNube, type Accesos, type Nube } from './tipos';
/** Servidor de mentira para probar en un solo navegador: cada pestaña es una persona. No aplica permisos. Código: 123456. */
const K = 'tudons-nube', S = 'tudons-sesion', canal = new BroadcastChannel(K), AHORA = { '.ahora': true };
const arbol = (): Record<string, any> => JSON.parse(localStorage.getItem(K) ?? '{}');
const coger = (o: any, ruta: string) => ruta.split('/').reduce((a, k) => a?.[k], o) ?? null;
const oyentes = new Set<() => void>(), sesiones = new Set<(u: string | null) => void>();
const avisa = () => oyentes.forEach((f) => f()); canal.onmessage = avisa; addEventListener('storage', avisa);
const entra = (u: string | null) => { if (u) sessionStorage.setItem(S, u); else sessionStorage.removeItem(S); sesiones.forEach((f) => f(u)); };
const C = 'tudons-correos', A = 'tudons-accesos', cuentas = (): Record<string, { u: string; k: string }> => JSON.parse(localStorage.getItem(C) ?? '{}');
const ponAcceso = (u: string, x: Accesos) => { const a = JSON.parse(localStorage.getItem(A) ?? '{}'); a[u] = { ...a[u], ...x }; localStorage.setItem(A, JSON.stringify(a)); };
export const nube: Nube = {
  AHORA, desfase: () => 0,
  oirSesion: (cb) => { sesiones.add(cb); queueMicrotask(() => cb(sessionStorage.getItem(S))); return () => sesiones.delete(cb); },
  pedirCodigo: async (tel) => async (c) => { if (c !== '123456') throw new ErrorNube('codigo'); const u = `u${tel.slice(1)}`; ponAcceso(u, { movil: tel }); entra(u); },
  entrarGoogle: async () => { ponAcceso('ugoogle', { google: 'ana@example.com' }); entra('ugoogle'); },
  crearCorreo: async (c, k) => { const m = cuentas(); if (m[c]) throw new ErrorNube('correoUsado'); const u = `uc${c.replace(/\W/g, '')}`; localStorage.setItem(C, JSON.stringify({ ...m, [c]: { u, k } })); ponAcceso(u, { correo: c }); entra(u); },
  entrarCorreo: async (c, k) => { const m = cuentas()[c]; if (!m || m.k !== k) throw new ErrorNube('clave'); entra(m.u); },
  recuperarClave: async () => {}, accesos: () => JSON.parse(localStorage.getItem(A) ?? '{}')[sessionStorage.getItem(S) ?? ''] ?? {},
  entrarApple: async () => { ponAcceso('uapple', { apple: 'Apple' }); entra('uapple'); }, unirApple: async () => ponAcceso(sessionStorage.getItem(S)!, { apple: 'Apple' }),
  unirGoogle: async () => ponAcceso(sessionStorage.getItem(S)!, { google: 'ana@example.com' }), unirCorreo: async (c, k) => { const u = sessionStorage.getItem(S)!, m = cuentas(); if (m[c]) throw new ErrorNube('correoUsado'); localStorage.setItem(C, JSON.stringify({ ...m, [c]: { u, k } })); ponAcceso(u, { correo: c }); },
  unirMovil: async (tel) => async (c) => { if (c !== '123456') throw new ErrorNube('codigo'); ponAcceso(sessionStorage.getItem(S)!, { movil: tel }); },
  salir: async () => entra(null), borrarAcceso: async () => entra(null),
  poner: async (r) => {
    const a = arbol(), t = Date.now();
    for (const [ruta, v] of Object.entries(r)) { const p = ruta.split('/'), u = p.pop()!; let o = a; for (const k of p) o = o[k] ??= {}; if (v === null) delete o[u]; else o[u] = JSON.parse(JSON.stringify(v), (_, x) => (x && x['.ahora'] ? t : x)); }
    localStorage.setItem(K, JSON.stringify(a)); canal.postMessage(1); avisa();
  },
  llamar: async (fn, d) => {
    const u = sessionStorage.getItem(S)!, a = arbol(), H = 36e5, fin = (r: object) => { localStorage.setItem(K, JSON.stringify(a)); canal.postMessage(1); avisa(); return r as never; };
    if (fn === 'amigo') { // versión mínima de functions/amigos.js
      const cs = ((a.servidor ??= {}).codigos ??= {}), ps = (a.servidor.padrinos ??= {}), am = (x: string) => ((a.amigos ??= {})[x] ??= {}), de = cs[d.codigo as string];
      if (d.accion === 'codigo') { const c = `ANA${Object.keys(cs).length + 222}`; cs[c] = u; am(u).codigo = c; return fin({ codigo: c }); }
      if (d.accion !== 'premio') { if (!a.usuarios?.[de]) return { error: 'codigo' } as never; const por = a.usuarios[de].nombre.split(' ')[0]; if (d.accion === 'mirar') return { nombre: por } as never; if (de === u) return { error: 'propio' } as never; ps[u] = de; am(u).invitado = { por }; return fin({}); }
      if (!ps[u] || am(u).invitado.hecho) return {} as never; am(u).invitado.hecho = true; (am(ps[u]).premios ??= {})[`p${Date.now()}`] = { t: Date.now(), nombre: a.usuarios[u].nombre.split(' ')[0], dias: 30 }; const s = ((a.suscripciones ??= {})[ps[u]] ??= {}); s.extra = (s.alta ?? Date.now()) + 60 * 864e5; return fin({ hecho: true });
    }
    const h0 = new Date().setHours(0, 0, 0, 0);
    if (d.accion === 'empezar' && localStorage.getItem('tudons-whoop-lleno')) return { error: 'lleno' } as never;
    if (d.accion === 'empezar') return { url: `${location.pathname}?code=bueno&state=${d.estado}` } as never;
    if (d.accion === 'desconectar') delete a.whoop?.[u];
    else { const ent = JSON.parse(localStorage.getItem('tudons-entrenos') ?? '{}'); (a.whoop ??= {})[u] = { estado: { ultima: Date.now(), completo: true }, entrenos: ent, cuerpo: { alt: 1.71, peso: 58, max: 180 }, siestas: { n1: { ini: h0 - 48 * H, dur: 25 } }, dias: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [i + 1, { c: { ini: h0 - i * 24 * H - H, ...(i ? { fin: h0 - (i - 1) * 24 * H - H } : {}), esf: 9 + (i % 5), kj: 9500, pas: 8200 }, r: { p: i ? 60 : 72, vfc: 50 + (i % 9), rep: 48, o2: 96.4, piel: 33.6 }, s: { ini: h0 - i * 24 * H - 5e5, fin: h0 - i * 24 * H + 7 * H, dur: 440, lig: 240, prof: 95, rem: 105, des: 30, nec: 480, deu: 20, int: 7, cic: 5, resp: 14.8, rend: 91, cons: 74, ef: 93 } }])) }; }
    localStorage.setItem(K, JSON.stringify(a)); canal.postMessage(1); avisa(); return { error: null } as never;
  },
  leer: async (ruta) => coger(arbol(), ruta),
  oir: (ruta, cb, _f, ultimos) => { let ant = ''; const f = () => { let v = coger(arbol(), ruta); if (v && typeof v === 'object' && !Object.keys(v).length) v = null; if (v && ultimos) v = Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-ultimos)); const s = JSON.stringify(v); if (s !== ant) { ant = s; cb(v); } }; oyentes.add(f); queueMicrotask(f); return () => oyentes.delete(f); },
};
