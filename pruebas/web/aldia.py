"""Una pestaña vieja se recarga sola cuando hay otra versión, pero no si se está escribiendo ni en un formulario."""
from playwright.sync_api import sync_playwright
import re
U = "http://localhost:4173/"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    def caso(ruta, antes=None, cambia=True, espera=1):
        c = b.new_context(); p = c.new_page(); n = {"doc": 0, "mira": 0, "ya": not antes}
        def sirve(r):
            n["mira"] += 1; x = r.fetch(); h = x.text(); r.fulfill(response=x, body=re.sub(r"assets/index-[\w-]+\.js", "assets/index-NUEVA123.js", h) if cambia and n["ya"] else h)
        p.route(re.compile("al-dia="), sirve); p.on("load", lambda _: n.__setitem__("doc", n["doc"] + 1))
        p.goto(U + ruta); p.wait_for_timeout(700)
        if antes: antes(p); n["ya"] = True; p.evaluate("Date.now = ((d) => () => d() + 120000)(Date.now)")  # ha pasado el minuto entre consultas
        p.evaluate("dispatchEvent(new Event('focus'))"); p.wait_for_timeout(1500)
        for _ in range(3): p.evaluate("dispatchEvent(new Event('focus'))"); p.wait_for_timeout(300)
        assert n["doc"] == espera, (ruta, n, espera); assert not antes or n["mira"] >= 2, n; return p, n
    p, n = caso("#/eventos", espera=2); assert n["mira"] <= 2, n  # recarga una sola vez, sin bucle
    caso("#/eventos", cambia=False); caso("#/nuevo")
    p, n = caso("#/perfil", antes=lambda p: p.locator("main input:not([type=file])").first.type("7"))
    p.evaluate("document.activeElement.blur(); location.hash = '#/eventos'"); p.wait_for_timeout(1500); assert n["doc"] == 2, n  # al salir de la pantalla, sí
    print("al día bien")
