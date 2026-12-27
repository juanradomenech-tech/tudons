"""Selector de periodo de Mis salidas: filtra totales, barras y lista."""
import pathlib, re
from playwright.sync_api import sync_playwright, expect
R = pathlib.Path(__file__).parent.parent / "fit-web"; URL = "http://localhost:4173/#/salidas"; expect.set_options(timeout=15000)
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []; c = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": 360, "height": 740}); p = c.new_page(); p.on("pageerror", lambda e: fallos.append(str(e))); p.route(re.compile("openfreemap"), lambda r: r.abort())
    p.clock.set_fixed_time("2026-12-27T19:00:00Z"); p.goto(URL); p.locator("input[type=file]").first.set_input_files([R / "garmin.zip", R / "anterior.fit", R / "rodillo.fit"]); t = p.locator(".tarjeta"); expect(t).to_have_count(3)
    ancho = lambda: p.evaluate("document.documentElement.scrollWidth > innerWidth"); bot = lambda n: p.get_by_role("button", name=n, exact=True); res = p.locator(".resumen")
    expect(bot("Todo")).to_have_attribute("aria-pressed", "true"); expect(res).to_contain_text("3 salidas"); assert p.locator(".semanas").bounding_box()["y"] < res.bounding_box()["y"]
    bot("Semana").click(); expect(p.locator(".nav-p h2")).to_have_text("Del 21 dic 2026 al 27 dic 2026"); expect(p.get_by_text("No hay salidas en este periodo.")).to_be_visible(); expect(t).to_have_count(0); expect(bot("Semana siguiente")).to_be_disabled()
    bot("Semana anterior").click(); expect(t).to_have_count(2); expect(res).to_contain_text("2 salidas"); expect(p.locator(".semanas li")).to_have_count(7); assert not ancho(); p.screenshot(path="/tmp/cap/p-semana.png", full_page=True)
    bot("Mes").click(); expect(t).to_have_count(3); expect(p.locator(".nav-p h2")).to_have_text("Diciembre de 2026"); expect(p.locator(".semanas li")).to_have_count(31); assert not ancho(); p.screenshot(path="/tmp/cap/p-mes.png")
    p.get_by_role("button", name="20 dic 2026").click(); expect(p.locator(".b-tit")).to_contain_text("0:55 20 dic 2026"); bot("Año").click(); expect(p.locator(".semanas li")).to_have_count(12);
    # Ninguna cifra se pisa con la de al lado ni las barras se tocan, a tamaño de iPhone
    pisa = "(q) => { const r = [...document.querySelectorAll(q)].map((x) => { const g = document.createRange(); g.selectNodeContents(x); const b = g.getBoundingClientRect(); return b.width ? b : x.getBoundingClientRect(); }).filter((b) => b.width); return r.some((b, i) => i && r[i - 1].right > b.left - 1); }"
    for q in [".barras-g button > b", ".barras-g i", ".barras-g small"]: assert not p.evaluate(pisa, q), q
    p.get_by_role("button", name="Diciembre de 2026").click(); expect(bot("Mes")).to_have_attribute("aria-pressed", "true"); expect(t).to_have_count(3)
    bot("Fechas").click(); p.get_by_label("Desde").fill("2026-12-13"); p.get_by_label("Hasta").fill("2026-12-13"); expect(t).to_have_count(1); expect(res).to_contain_text("1 salida"); p.get_by_label("Hasta").fill("2026-12-01"); expect(p.get_by_role("alert")).to_contain_text("Elige una fecha"); p.get_by_label("Hasta").fill("2026-12-17"); expect(t).to_have_count(2); assert not ancho(); p.screenshot(path="/tmp/cap/p-fechas.png")
    t.first.locator("a").click(); p.get_by_role("link", name="Mis salidas").first.click(); expect(p.get_by_label("Desde")).to_have_value("2026-12-13"); expect(t).to_have_count(2)
    p.set_viewport_size({"width": 320, "height": 640}); p.wait_for_timeout(300)
    for n in ["Semana", "Mes", "Año", "Fechas", "Todo"]: bot(n).click(); assert not ancho(), n
    p.set_viewport_size({"width": 1280, "height": 900}); bot("Año").click(); p.wait_for_timeout(300); p.screenshot(path="/tmp/cap/p-pc.png")
    assert not fallos, fallos; print("periodo bien")
