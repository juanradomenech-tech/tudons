"""Importar y analizar salidas, en móvil y ordenador. Uso: igual que recorrido.py (antes: npx vite-node pruebas/generar-fit.ts)."""
import sys, re, pathlib
from playwright.sync_api import sync_playwright, expect
FIT = pathlib.Path(__file__).parent.parent / "fit-web"; CAP = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/cap"); CAP.mkdir(exist_ok=True)
URL = "http://localhost:4173/#/"
def probar(b, nombre, **ctx):
    c = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", **ctx); p = c.new_page(); fallos = []
    p.route(re.compile("openfreemap"), lambda r: r.abort())
    p.on("console", lambda m: fallos.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text else None); p.on("pageerror", lambda e: fallos.append(str(e)))
    def foto(n):
        p.wait_for_timeout(400); assert not p.evaluate("document.documentElement.scrollWidth > innerWidth"), f"{n} se sale de lado"
        p.screenshot(path=str(CAP / f"{nombre}-s{n}.png"), full_page=True)
    p.goto(URL + "salidas"); foto("0-vacio"); f = p.locator("input[type=file]")
    f.set_input_files([FIT / x for x in ["garmin.zip", "anterior.fit", "rodillo.fit", "roto.fit"]])
    expect(p.locator(".resultados li")).to_have_count(4, timeout=20000); expect(p.locator(".resultados .mal")).to_have_text("roto.fit: no es un archivo FIT ni GPX."); expect(p.locator(".tarjeta")).to_have_count(3)
    f.set_input_files(FIT / "garmin.zip"); expect(p.locator(".resultados")).to_contain_text("ya la tenías"); expect(p.locator(".tarjeta")).to_have_count(3)
    f.set_input_files(FIT / "reloj.fit"); expect(p.locator(".resultados")).to_contain_text("misma salida"); expect(p.locator(".tarjeta")).to_have_count(3); foto("1-lista"); p.get_by_role("button", name="Lista", exact=True).click(); expect(p.locator(".fila")).to_have_count(3); expect(p.locator(".tarjeta")).to_have_count(0); assert "NaN" not in p.locator(".filas").inner_text(); foto("1-filas"); p.get_by_role("button", name="Tarjetas").click(); expect(p.locator(".tarjeta")).to_have_count(3)
    # Vatios del Garmin y pulso del reloj, juntos
    p.locator(".resultados a").click(); expect(p.locator(".cab")).to_contain_text("Domingo, 20 de diciembre"); expect(p.locator(".cab")).to_contain_text("Empezaste a las 09:00"); expect(p.locator(".cab")).to_contain_text("Garmin Edge 840")
    for x in ["Pulso medio", "Vatios medios", "Carga"]: expect(p.locator(".cab")).to_contain_text(x)
    expect(p.locator(".fuentes li")).to_have_count(2); expect(p.locator(".puertos")).to_contain_text("menos que antes")
    expect(p.get_by_label("Datos principales").locator("option:checked")).to_contain_text("Edge 840"); expect(p.locator(".fuentes li", has_text="De aquí sale el pulso")).to_contain_text("Suunto")
    s = p.get_by_role("slider"); s.focus(); p.keyboard.press("PageUp"); p.keyboard.press("PageUp"); expect(p.locator(".lectura")).to_contain_text("km 10,0"); expect(p.locator(".g-cab b").nth(1)).to_have_text(re.compile(r"2[789]\d|30\d")); foto("2-analisis")
    p.get_by_label("Datos principales").select_option(index=1); expect(p.locator(".cab")).to_contain_text("Suunto"); expect(p.locator(".cab")).not_to_contain_text("Vatios medios"); p.get_by_label("Datos principales").select_option(index=0); expect(p.locator(".cab")).to_contain_text("Vatios medios")
    # Perfil: errores, sugerencia y efecto en el análisis
    p.get_by_role("link", name="Perfil").click(); p.get_by_label("Peso").fill("7"); p.get_by_role("button", name="Guardar", exact=True).click(); expect(p.get_by_text("Escribe un peso entre 30 y 200 kg.")).to_be_visible(); foto("3-perfil")
    p.get_by_label("Peso").fill("70,5"); p.get_by_label("FTP (vatios)").fill("250"); p.get_by_role("button", name="Usar este").first.click(); p.get_by_role("button", name="Guardar", exact=True).click(); expect(p.get_by_text("Guardado.")).to_be_visible()
    p.go_back(); expect(p.locator(".puertos")).to_contain_text("W/kg"); expect(p.get_by_text("Calculadas con un FTP de 250 W.")).to_be_visible()
    # Rodillo sin GPS
    p.get_by_role("link", name="Salidas", exact=True).click(); p.locator(".tarjeta", has_text="Sin recorrido GPS").click(); expect(p.locator(".g-cab").first).to_contain_text("Pulso"); expect(p.locator(".mapa")).to_have_count(0); p.get_by_role("slider").focus(); p.keyboard.press("ArrowRight"); foto("4-rodillo")
    p.get_by_role("button", name="Cambiar nombre").click(); p.get_by_role("textbox", name="Nombre").fill("Rodillo en casa"); p.get_by_role("dialog").get_by_role("button", name="Guardar", exact=True).click(); expect(p.locator("h1")).to_have_text("Rodillo en casa")
    p.get_by_role("button", name="Borrar").click(); p.get_by_role("dialog").get_by_role("button", name="Borrar").click(); expect(p.locator(".tarjeta")).to_have_count(2)
    c2 = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", **ctx); p, vieja = c2.new_page(), p; p.route(re.compile("openfreemap"), lambda r: r.abort()); p.on("pageerror", lambda e: fallos.append(str(e)))
    p.goto(URL + "salidas"); p.get_by_role("button", name="Ver con salidas de ejemplo").click(); expect(p.locator(".tarjeta")).to_have_count(2, timeout=20000); foto("5-ejemplos"); p.get_by_role("button", name="Lista", exact=True).click(); p.reload(); expect(p.locator(".fila")).to_have_count(2); p.locator(".fila a").first.click(); expect(p).to_have_url(re.compile("salida/")); p.goto(URL + "salidas"); p.get_by_role("button", name="Tarjetas").click(); p.locator(".tarjeta").first.click(); expect(p.locator(".cab")).to_contain_text("Ejemplo inventado"); foto("6-ejemplo")
    assert not fallos, fallos; print(nombre, "bien"); c.close(); c2.close()
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--use-angle=swiftshader", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"])
    probar(b, "movil", viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True)
    probar(b, "pequeno", viewport={"width": 360, "height": 740})
    probar(b, "ordenador", viewport={"width": 1360, "height": 900})
    b.close()
