"""Preguntar a Tudons (VITE_NUBE=local). Uso: pregunta.py CARPETA [puerto]"""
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
    p.set_viewport_size({"width": 393, "height": 852}); p.goto(URL + "#/"); p.wait_for_timeout(2500); p.screenshot(path=sys.argv[1] + "/pre-porta.png"); cdp = c.new_cdp_session(p); ch = p.locator("dialog.charla"); pes = p.locator(".pre-b")
    def dedo(x, y0, y1, pausa=40, foto=None):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y0}]})
        for k in range(1, 11): cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y0 + (y1 - y0) * k / 10}]}); p.wait_for_timeout(pausa)
        if foto: p.screenshot(path=foto)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); p.wait_for_timeout(450)
    q = pes.bounding_box(); yp = q["y"] + 30
    dedo(200, yp, yp - 90, 90); assert ch.count() == 0  # poco y despacio: se vuelve abajo
    dedo(200, yp, yp - 380, 40, sys.argv[1] + "/pre-dedo.png"); assert abs(ch.bounding_box()["y"] + ch.bounding_box()["height"] - 852) < 2
    y = ch.bounding_box()["y"]; dedo(200, y + 20, y + 60, 90); assert ch.count() == 1 and abs(ch.bounding_box()["y"] - y) < 2; dedo(200, y + 20, y + 400); assert ch.count() == 0
    dedo(200, yp, yp - 60, 2); assert ch.count() == 1; ch.get_by_role("button", name="Cerrar").click(); expect(ch).to_have_count(0); pes.click()
    expect(ch).to_contain_text("Tu Índice Tudons es"); expect(ch.get_by_role("button", name="Preguntar", exact=True)).to_be_disabled(); print(ch.locator(".pre-r").inner_text().replace("\n", " | ")); p.wait_for_timeout(2600); p.screenshot(path=sys.argv[1] + "/pre-0.png")
    def di(x, tiene):
        p.get_by_label("Tu pregunta o tu plan").fill(x); p.keyboard.press("Enter"); u = ch.locator(".pre-l > li").last; expect(u.locator(".pre-q")).to_contain_text(x); expect(u).to_contain_text(tiene); z = u.inner_text(); assert "NaN" not in z and "undefined" not in z, z; assert not ancho()
    di("sí, todo bien", "Me alegro"); di("¿Cómo estoy hoy?", "Tu Índice Tudons es"); di("Mañana 70 km con 1.200 m y el domingo descanso", "Tu plan, calculado"); p.wait_for_timeout(2600); p.screenshot(path=sys.argv[1] + "/pre-1.png"); di("¿Y si lo hago el martes?", "Martes"); di("¿Qué me toca mañana?", "pico de forma"); di("¿Cuál fue mi salida más dura del mes pasado?", "La más dura"); di("¿Cómo llego a mi próximo evento?", "No tienes ningún evento"); di("Cuéntame un chiste", "aún no sé"); di("tengo dolor en el pecho", "112")
    ch.get_by_role("button", name="Cerrar").click(); expect(ch).to_have_count(0); p.get_by_role("button", name="Pregúntame o dime tu plan").click(); expect(ch.locator(".pre-q")).to_have_count(9); ch.get_by_role("button", name="Nueva charla").click(); expect(ch.locator(".pre-q")).to_have_count(0)
    p.evaluate("localStorage.setItem('tudons-tema', 'dia')"); p.set_viewport_size({"width": 1280, "height": 900}); p.reload(); p.get_by_role("button", name="Pregúntame o dime tu plan").click(); di("Hoy 4 horas fuerte, mañana 120 km y el lunes 2 horas suave", "Tu plan, calculado"); p.wait_for_timeout(3500); p.screenshot(path=sys.argv[1] + "/pre-2.png"); p.keyboard.press("Escape"); expect(ch).to_have_count(0)
    print("pregunta bien", fallos); assert not fallos
