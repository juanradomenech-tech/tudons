"""Informe del año, del mes y del trimestre (VITE_NUBE=local). Uso: informe.py CARPETA [puerto]"""
import sys, base64, json, re, time, pathlib
from playwright.sync_api import sync_playwright, expect
R = pathlib.Path(__file__).parent.parent / "fit-web"; URL = "http://localhost:" + (sys.argv[2] if len(sys.argv) > 2 else "4173") + "/"; expect.set_options(timeout=20000)
METE = """async () => { for (const { name } of await indexedDB.databases()) { if (name !== 'tudons-salidas') continue; const d = await new Promise((r) => { const q = indexedDB.open(name); q.onsuccess = () => r(q.result); }), o = d.transaction('salidas', 'readwrite').objectStore('salidas'), l = await new Promise((r) => { const q = o.getAll(); q.onsuccess = () => r(q.result); }), x = l.find((y) => y?.resumen); for (let m = 1; m < 200; m++) { if (m % 7 === 3) continue; const z = structuredClone(x); z.id = 'u' + m; z.inicio = Date.now() / 1000 - m * 86400; z.resumen.wNorm = 170 + (m % 5) * 5; z.resumen.marcha = 3600 * (1 + (m % 3) * 0.4); z.resumen.mejores = { ...z.resumen.mejores, 1200: m === 2 ? 300 : 170 + (m % 5) * 3 }; o.put(z, z.id); } await new Promise((r) => (o.transaction.oncomplete = r)); } }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []; c = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True); p = c.new_page()
    p.on("pageerror", lambda e: fallos.append(str(e))); p.route(re.compile("openfreemap"), lambda r: r.abort())
    ancho = lambda: p.evaluate("document.documentElement.scrollWidth > innerWidth")
    p.goto(URL); p.evaluate("([n]) => { localStorage.setItem('tudons-nube', n); sessionStorage.setItem('tudons-sesion', 'u1'); }", [json.dumps({"ajustes": {"indice": {"p": {"corazon": 1, "recuperacion": 1, "constantes": 1, "sueno": 1, "carga": 1}, "e": {"forma": 1, "fatiga": 1, "frescura": 1, "pasos": 1, "esfuerzo": 1}, "sube": 10, "baja": 25, "resta": 4, "tope": 12}}, "usuarios": {"u1": {"nombre": "Ana", "condiciones": 1}}})])
    # Una respuesta que este navegador no pidió se rechaza
    p.goto(URL + "?code=ajeno&state=zzzzzzzz"); expect(p.get_by_text("No se ha podido conectar WHOOP")).to_be_visible(); assert "code=" not in p.url
    p.goto(URL + "#/salidas"); p.locator("input[type=file]").first.set_input_files(R / "garmin.zip"); expect(p.locator(".tarjeta")).to_have_count(1); assert p.locator(".whoop").count() == 0
    p.goto(URL + "#/"); p.get_by_role("main").get_by_role("link", name="Conectores").click(); p.get_by_role("button", name="Conectar WHOOP").click(); p.screenshot(path=sys.argv[1] + "/whoop-acepto.png")
    ini = p.evaluate("""async () => { const bases = await indexedDB.databases(); for (const { name } of bases) { const d = await new Promise((r) => { const q = indexedDB.open(name); q.onsuccess = () => r(q.result); }); for (const s of d.objectStoreNames) { const l = await new Promise((r) => { const q = d.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); }); for (const x of l.flat()) if (x?.resumen) return [x.inicio, x.resumen.total]; } } }""")
    p.evaluate("([a, d]) => localStorage.setItem('tudons-entrenos', JSON.stringify({ e1: { ini: a * 1000, fin: (a + d) * 1000, esf: 11.4, med: 143, max: 171, z: [60, 600, 1200, 900, 300, 20] } }))", ini)
    p.evaluate("localStorage.setItem('tudons-whoop-lleno', '1')"); p.get_by_role("button", name="Acepto y conecto").click(); expect(p.get_by_text("Las plazas para conectar WHOOP están completas")).to_be_visible(); assert not ancho(); p.screenshot(path=sys.argv[1] + "/whoop-lleno.png", full_page=True); p.evaluate("localStorage.removeItem('tudons-whoop-lleno')"); p.get_by_role("button", name="Conectar WHOOP").click()
    p.get_by_role("button", name="Acepto y conecto").click(); expect(p.get_by_text("WHOOP conectado.")).to_be_visible(); assert "code=" not in p.url; expect(p.get_by_text("Conectado. Última consulta")).to_be_visible(); assert not ancho(); p.screenshot(path=sys.argv[1] + "/whoop-perfil.png", full_page=True)
    p.get_by_role("link", name="Ver mis datos").click(); c1 = p.locator(".cuerpo-p"); expect(c1).to_contain_text("Cómo estás hoy"); expect(c1).to_contain_text("sueles 60 %"); expect(c1).to_contain_text("7:20"); expect(c1).to_contain_text("Pasos"); expect(p.locator(".tendencias:not(.pulso-r *) section")).to_have_count(10); assert "NaN" not in c1.inner_text()
    p.evaluate(METE)
    p.goto(URL + "#/eventos"); p.reload(); p.get_by_role("button", name="Ver con recorridos de ejemplo").click(); p.wait_for_timeout(800)
    import datetime as dt
    p.add_init_script("{ const k = +(sessionStorage.getItem('dif') || 0), D = Date, N = D.now.bind(D); if (k) { const F = function (...a) { return new.target ? (a.length ? new D(...a) : new D(N() + k)) : D(); }; F.prototype = D.prototype; F.UTC = D.UTC; F.parse = D.parse; F.now = () => N() + k; globalThis.Date = F; } }")
    def pon(d): p.evaluate("(m) => sessionStorage.setItem('dif', m)", str(int((d - dt.datetime.now()).total_seconds() * 1000)) if d else "0")
    for n, ruta, d, w in (("2026", "#/informe", None, 393), ("2026x", "#/informe/2026", None, 1280), ("ene", "#/informe/2027-01", dt.datetime(2027, 1, 20, 10), 393), ("t1", "#/informe/2027-T1", dt.datetime(2027, 4, 2, 10), 393), ("porta", "#/", None, 393)):
        p.goto(URL + ruta); pon(d); p.set_viewport_size({"width": w, "height": 900}); p.reload(); p.wait_for_timeout(3000); print(n, ancho(), p.locator("h1").inner_text()); assert "NaN" not in p.locator("main").inner_text() and "undefined" not in p.locator("main").inner_text()
        if n == "porta": p.locator(".itu").first.screenshot(path=sys.argv[1] + "/inf-porta.png"); continue
        if n == "2026":
            # El dedo recorre los meses y los días
            cdp = c.new_cdp_session(p)
            for sel, pide in ((".inf-g .inf-b", "Noviembre"), (".itu .inf-b", None)):
                o = p.locator(sel); o.scroll_into_view_if_needed(); p.evaluate("(s) => scrollBy(0, document.querySelector(s).getBoundingClientRect().top - 300)", sel); q = o.bounding_box(); txt = p.locator(sel.split(" ")[0] + " .inf-sel").last; antes = txt.inner_text(); yy = q["y"] + 60
                cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": q["x"] + 20, "y": yy}]})
                for k in range(1, 11): cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": q["x"] + 20 + (q["width"] * 10.5 / 12 - 20) * k / 10, "y": yy}]})
                cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); p.wait_for_timeout(200); print(antes, "->", txt.inner_text()); assert txt.inner_text() != antes and (not pide or pide in txt.inner_text())
        p.screenshot(path=f"{sys.argv[1]}/inf-{n}.png", full_page=True)
    print("ok", fallos)
