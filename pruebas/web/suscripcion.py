"""Suscripción con el servidor de mentira: apagada, gratis, terminada y pagada. Uso: suscripcion.py [carpeta]."""
import json, pathlib, re, sys, time
from playwright.sync_api import sync_playwright, expect
CAP = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/cap"); CAP.mkdir(exist_ok=True); URL = "http://localhost:4173/#/"; D = 864e5; expect.set_options(timeout=10000)
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []; p = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": 390, "height": 800}).new_page(); p.on("pageerror", lambda e: fallos.append(str(e)))
    def ir(r): p.goto("about:blank"); p.goto(URL + r); p.wait_for_timeout(500)
    def srv(aj, s=None):
        p.evaluate("""([aj, s]) => { const a = JSON.parse(localStorage.getItem('tudons-nube') ?? '{}'); a.ajustes = { suscripcion: aj }; if (s) for (const u in a.usuarios ?? {}) (a.suscripciones ??= {})[u] = s; localStorage.setItem('tudons-nube', JSON.stringify(a)); }""", [aj, s])
    def foto(n): assert not p.evaluate("document.documentElement.scrollWidth > innerWidth"), n; p.screenshot(path=str(CAP / f"sus-{n}.png"), full_page=True)
    ya = time.time() * 1000; on = {"activa": True, "desde": ya - 200 * D}
    ir("nuevo"); expect(p.locator("#f-nombre")).to_be_visible()  # apagada y sin cuenta: como siempre
    srv(on); ir("nuevo"); expect(p.get_by_text("30 días gratis con todo")).to_be_visible(); foto("sin-cuenta"); ir("salidas"); expect(p.get_by_role("link", name="Entrar para importar").first).to_be_visible()
    ir("entrar"); p.get_by_role("button", name="Google").click(); p.get_by_label("Nombre").fill("Ana"); p.get_by_role("checkbox").nth(0).check(); p.get_by_role("button", name="Continuar").click()
    ir("perfil"); expect(p.get_by_text("Te quedan 30 días gratis")).to_be_visible(); expect(p.get_by_text("se gestiona en la app de Tudons para iPhone")).to_be_visible(); foto("gratis"); ir("nuevo"); expect(p.locator("#f-nombre")).to_be_visible()
    srv(on, {"alta": ya - 40 * D}); ir("nuevo"); expect(p.get_by_text("han terminado")).to_be_visible(); foto("fin"); ir("salidas"); expect(p.get_by_role("link", name="Ver suscripción").first).to_be_visible(); ir("evento/x"); ir("eventos"); expect(p.locator("h1").first).to_be_visible()
    srv(on, {"alta": 1, "hasta": ya + 200 * D, "producto": "tudons.anual", "renueva": True}); ir("perfil"); expect(p.get_by_text("Plan anual. Se renueva el")).to_be_visible(); foto("pagada")
    srv(on, {"alta": 1, "siempre": True}); ir("perfil"); expect(p.get_by_text("Tienes Tudons completo")).to_be_visible(); ir("nuevo"); expect(p.locator("#f-nombre")).to_be_visible()
    srv({"activa": False}, {"alta": 1}); ir("perfil"); expect(p.locator("#suscripcion")).to_have_count(0)
    assert not p.locator("a[href*=apple]").count(); assert not fallos, fallos; print("suscripcion: bien")
