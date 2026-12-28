"""Guardar una copia en un dispositivo y recuperarla en otro."""
import re, sys, pathlib
from playwright.sync_api import sync_playwright, expect
R = pathlib.Path(__file__).parent.parent; URL = "http://localhost:4173/#/"
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []
    def pag():
        p = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": 360, "height": 740}).new_page(); p.route(re.compile("openfreemap"), lambda r: r.abort()); p.on("pageerror", lambda e: fallos.append(str(e))); return p
    a = pag(); a.goto(URL + "perfil"); a.get_by_role("button", name="Guardar copia").click(); expect(a.get_by_text("Todavía no tienes eventos")).to_be_visible()
    a.get_by_label("Peso").fill("70,5"); a.get_by_role("button", name="Guardar", exact=True).click()
    a.goto(URL + "salidas"); a.locator("input[type=file]").set_input_files([R / "fit-web" / x for x in ["garmin.zip", "reloj.fit", "anterior.fit"]]); expect(a.locator(".tarjeta")).to_have_count(2, timeout=20000)
    a.goto(URL + "nuevo"); a.locator("input[type=file]").set_input_files(R / "gpx" / "bucle.gpx"); a.locator("#f-nombre").fill("Mi marcha"); a.get_by_label("Fecha").fill("2027-05-02"); a.get_by_label("Hora de salida").fill("08:00"); a.get_by_role("button", name="Crear evento").click(); expect(a.locator("h1")).to_have_text("Mi marcha")
    a.goto(URL); a.goto(URL + "perfil")
    with a.expect_download() as d: a.get_by_role("button", name="Guardar copia").click()
    expect(a.get_by_text("1 evento y 2 salidas")).to_be_visible(); f = "/tmp/" + d.value.suggested_filename; d.value.save_as(f); print(d.value.suggested_filename)
    o = pag(); o.goto(URL + "perfil"); s = o.locator("input[type=file]"); s.set_input_files(R / "gpx" / "roto.gpx"); expect(o.get_by_role("alert")).to_contain_text("no es una copia")
    s.set_input_files(f); expect(o.get_by_text("Añadido: 1 evento y 2 salidas.")).to_be_visible(); expect(o.get_by_label("Peso")).to_have_value("70,5"); s.set_input_files(f); expect(o.get_by_text("ya estaba aquí")).to_be_visible(); o.screenshot(path="/tmp/cap/copia.png", full_page=True)
    assert not o.evaluate("document.documentElement.scrollWidth > innerWidth")
    for p in (a, o): p.goto(URL + "salidas"); p.locator(".tarjeta").first.click(); p.locator(".cab .datos").first.wait_for()
    assert a.locator(".cab").inner_text() == o.locator(".cab").inner_text(); o.goto(URL + "eventos"); expect(o.locator(".tarjeta")).to_contain_text("Mi marcha"); assert not fallos, fallos; print("copia bien")
