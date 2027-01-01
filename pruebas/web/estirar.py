"""Estirar para actualizar (VITE_NUBE=local). Uso: estirar.py PUERTO CARPETA"""
import sys
from playwright.sync_api import sync_playwright
T = """([tipo, y, s]) => { const e = document.querySelector(s || 'main h1') || document.body, t = new Touch({ identifier: 1, target: e, clientX: 150, clientY: y }); e.dispatchEvent(new TouchEvent(tipo, { bubbles: true, touches: tipo === 'touchend' ? [] : [t], changedTouches: [t] })); }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(); c = b.new_context(viewport={"width": 390, "height": 760}, is_mobile=True, has_touch=True, device_scale_factor=2, locale="es-ES"); p = c.new_page()
    p.goto(f"http://localhost:{sys.argv[1]}/#/eventos"); p.wait_for_timeout(1500); p.evaluate("window.__n = 0; addEventListener('tudons-refresca', (e) => { window.__n++; e.detail.push(new Promise((r) => setTimeout(r, 900))); })")
    def tira(d, suelta=True):
        p.evaluate(T, ["touchstart", 200, None])
        for y in range(200, 200 + d + 1, 20): p.evaluate(T, ["touchmove", y, None])
        if suelta: p.evaluate(T, ["touchend", 200 + d, None])
    tira(60); p.wait_for_timeout(200); assert p.evaluate("window.__n") == 0 and p.locator(".estirar").count() == 0
    tira(120, False); p.wait_for_timeout(150); assert "Suelta" in p.locator(".estirar").text_content(); p.screenshot(path=sys.argv[2] + "/estirar.png")
    p.evaluate(T, ["touchend", 320, None]); p.wait_for_timeout(200); assert p.evaluate("window.__n") == 1 and "Actualizando" in p.locator(".estirar").text_content(); p.screenshot(path=sys.argv[2] + "/estirar-va.png")
    p.locator(".estirar").wait_for(state="detached", timeout=5000); print("estirar bien")
