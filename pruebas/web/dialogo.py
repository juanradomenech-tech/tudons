"""Los botones de un diálogo responden al dedo a la primera, también con un campo enfocado."""
import pathlib, re
from playwright.sync_api import sync_playwright, expect
FIT = pathlib.Path(__file__).parent.parent / "fit-web"
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--use-angle=swiftshader", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"])
    for movil in (True, False):
        c = b.new_context(viewport={"width": 393, "height": 740}, is_mobile=movil, has_touch=movil, locale="es-ES"); p = c.new_page(); p.route(re.compile("openfreemap"), lambda r: r.abort())
        toca = lambda l: l.tap() if movil else l.click()
        p.goto("http://localhost:4173/#/salidas"); p.locator("input[type=file]").set_input_files(FIT / "rodillo.fit"); p.locator(".tarjeta").first.click()
        q = p.get_by_role("button", name="Cambiar nombre"); d = p.get_by_role("dialog"); campo = d.get_by_role("textbox"); titulo = p.locator("h1").inner_text()
        toca(q); toca(campo); campo.fill("Otro"); toca(d.get_by_role("button", name="Cancelar")); expect(d).to_have_count(0); assert p.locator("h1").inner_text() == titulo
        toca(q); toca(campo); campo.fill("Rodillo en casa"); toca(d.get_by_role("button", name="Guardar")); expect(d).to_have_count(0); expect(p.locator("h1")).to_have_text("Rodillo en casa")
        toca(p.get_by_role("button", name="Borrar")); toca(d.get_by_role("button", name="Cancelar")); expect(d).to_have_count(0); c.close()
    print("diálogo bien")
