"""Conectar WHOOP, ver el día y el pulso en una salida (VITE_NUBE=local)."""
import base64, json, re, time, pathlib
from playwright.sync_api import sync_playwright, expect
R = pathlib.Path(__file__).parent.parent / "fit-web"; URL = "http://localhost:4173/"; expect.set_options(timeout=20000)
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []; c = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": 360, "height": 740}); p = c.new_page()
    p.on("pageerror", lambda e: fallos.append(str(e))); p.route(re.compile("openfreemap"), lambda r: r.abort())
    ancho = lambda: p.evaluate("document.documentElement.scrollWidth > innerWidth")
    p.goto(URL); p.evaluate("([n]) => { localStorage.setItem('tudons-nube', n); sessionStorage.setItem('tudons-sesion', 'u1'); }", [json.dumps({"usuarios": {"u1": {"nombre": "Ana", "condiciones": 1}}})])
    # Una respuesta que este navegador no pidió se rechaza
    p.goto(URL + "?code=ajeno&state=zzzzzzzz"); expect(p.get_by_text("No se ha podido conectar WHOOP")).to_be_visible(); assert "code=" not in p.url
    p.goto(URL + "#/salidas"); p.locator("input[type=file]").first.set_input_files(R / "garmin.zip"); expect(p.locator(".tarjeta")).to_have_count(1); assert p.locator(".whoop").count() == 0
    p.goto(URL + "#/perfil"); p.get_by_role("button", name="Conectar WHOOP").click(); p.screenshot(path="/tmp/cap/whoop-acepto.png")
    ini = p.evaluate("""async () => { const bases = await indexedDB.databases(); for (const { name } of bases) { const d = await new Promise((r) => { const q = indexedDB.open(name); q.onsuccess = () => r(q.result); }); for (const s of d.objectStoreNames) { const l = await new Promise((r) => { const q = d.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); }); for (const x of l.flat()) if (x?.resumen) return [x.inicio, x.resumen.total]; } } }""")
    p.evaluate("([a, d]) => localStorage.setItem('tudons-entrenos', JSON.stringify({ e1: { ini: a * 1000, fin: (a + d) * 1000, esf: 11.4, med: 143, max: 171, z: [60, 600, 1200, 900, 300, 20] } }))", ini)
    p.get_by_role("button", name="Acepto y conecto").click(); expect(p.get_by_text("WHOOP conectado.")).to_be_visible(); assert "code=" not in p.url; expect(p.get_by_text("Conectado. Última consulta")).to_be_visible(); assert not ancho(); p.screenshot(path="/tmp/cap/whoop-perfil.png", full_page=True)
    p.goto(URL + "#/salidas"); w = p.locator(".whoop"); expect(w).to_contain_text("Cómo estás hoy"); expect(w).to_contain_text("72"); expect(w).to_contain_text("Tu media de 30 días: 60 %"); expect(w).to_contain_text("7:20"); assert not ancho(); p.screenshot(path="/tmp/cap/whoop-hoy.png")
    p.locator(".tarjeta a").click(); expect(p.get_by_text("Tu cuerpo ese día, según WHOOP")).to_be_visible(); expect(p.locator(".datos.segunda")).to_contain_text("Pulso medio (WHOOP). Máximo: 171"); expect(p.get_by_text("Zonas de pulso, según WHOOP")).to_be_visible(); expect(p.get_by_text("no trae pulso")).to_have_count(0); assert not ancho(); p.screenshot(path="/tmp/cap/whoop-salida.png", full_page=True)
    p.goto(URL + "#/perfil"); p.get_by_role("button", name="Desconectar").click(); p.get_by_role("dialog").get_by_role("button", name="Desconectar").click(); expect(p.get_by_role("button", name="Conectar WHOOP")).to_be_visible()
    assert not fallos, fallos; print("whoop bien")
