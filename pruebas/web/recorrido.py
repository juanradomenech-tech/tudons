"""Recorrido completo en un navegador, en móvil y ordenador, sin errores de consola.
Uso: npm run build && npx vite preview --port 4173 &  python3 pruebas/web/recorrido.py [carpeta-capturas]"""
import sys, re, pathlib
from playwright.sync_api import sync_playwright, expect
GPX = pathlib.Path(__file__).parent.parent / "gpx"; CAP = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/cap"); CAP.mkdir(exist_ok=True)
URL = "http://localhost:4173/"
def probar(b, nombre, **ctx):
    c = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", accept_downloads=True, **ctx); p = c.new_page(); fallos = []
    # El fondo del mapa viene de fuera: aquí se corta para probar que la app funciona sin él.
    p.route(re.compile("openfreemap"), lambda r: r.abort())
    p.on("console", lambda m: fallos.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text else None); p.on("pageerror", lambda e: fallos.append(str(e)))
    foto = lambda n, todo=True: p.screenshot(path=str(CAP / f"{nombre}-{n}.png"), full_page=todo)
    sinDesborde = lambda: (_ for _ in ()).throw(AssertionError("se sale de lado")) if p.evaluate("document.documentElement.scrollWidth > innerWidth") else None
    p.goto(URL); foto("0-vacio"); p.get_by_role("button", name="Ver con recorridos de ejemplo").click()
    expect(p.locator(".tarjeta")).to_have_count(2); p.wait_for_timeout(300); sinDesborde(); foto("1-inicio"); p.get_by_role("button", name="Lista", exact=True).click(); expect(p.locator(".fila")).to_have_count(2); sinDesborde(); foto("1-filas"); p.get_by_role("button", name="Tarjetas").click()
    p.get_by_text("Marcha de las Torcaces").click(); expect(p.get_by_text("No se ha podido cargar el fondo")).to_be_visible(timeout=15000); expect(p.locator(".maplibregl-canvas")).to_be_visible(); assert p.locator(".maplibregl-canvas").bounding_box()["height"] > 250, "mapa sin alto"
    p.wait_for_timeout(1200); sinDesborde(); foto("2-evento")
    # Perfil con teclado y puntero
    s = p.get_by_role("slider"); s.focus(); p.keyboard.press("End"); expect(p.locator(".lectura")).to_contain_text("118,5"); p.keyboard.press("Home")
    caja = s.bounding_box(); p.mouse.move(caja["x"] + caja["width"] / 2, caja["y"] + 120); expect(p.locator(".lectura")).to_contain_text("km 59")
    # Punto: errores dentro del formulario, alta, edición y baja
    p.get_by_role("button", name="Añadir punto").click(); d = p.get_by_role("dialog")
    d.get_by_text("Corte", exact=True).click(); d.get_by_label("Kilómetro").fill("500"); d.get_by_role("button", name="Guardar").click()
    expect(d.get_by_text("Escribe un kilómetro entre 0 y 118,5.")).to_be_visible(); expect(d.get_by_text("Un corte necesita su hora.")).to_be_visible(); foto("3-punto", False)
    d.get_by_label("Kilómetro").fill("40,5"); d.get_by_label("Hora de corte").fill("09:00"); d.get_by_label("Nombre").fill("Cruce de la Vega"); d.get_by_role("button", name="Guardar").click()
    f = p.locator(".col-listas .ruta li", has_text="Cruce de la Vega"); expect(f).to_contain_text("40,5"); expect(f).to_contain_text("tarde")
    p.reload(); expect(f).to_be_visible(); f.get_by_role("button").click(); d.get_by_role("button", name="Quitar punto").click(); expect(f).to_have_count(0)
    # Simulación hasta la meta, pasando por parada y pérdida de señal
    p.get_by_role("button", name="Simular la salida").click(); p.locator("label", has_text="×900").click(); vistos = set()
    for _ in range(600):
        vistos.add(p.locator(".sim").get_attribute("data-estado") if p.locator(".sim").count() else None)
        if "sinSenal" in vistos and not (CAP / f"{nombre}-4-sin-senal.png").exists() : foto("4-sin-senal")
        if "meta" in vistos: break
        p.wait_for_timeout(60)
    assert {"marcha", "parado", "sinSenal", "meta"} <= vistos, vistos
    expect(p.locator(".sim")).to_contain_text("0,0km"); p.get_by_role("button", name="Terminar").click()
    with p.expect_download() as dl: p.get_by_role("button", name="Descargar GPX").click()
    baj = CAP / f"{nombre}.gpx"; dl.value.save_as(baj)
    # Crear con errores, con un archivo que no vale y con uno bueno
    p.goto(URL + "#/nuevo"); p.get_by_role("button", name="Crear evento").click()
    for x in ["Elige el archivo GPX", "Escribe el nombre", "Elige la fecha", "Indica la hora"]: expect(p.get_by_text(x)).to_be_visible()
    foto("5-errores")
    arch = p.locator("#f-gpx"); arch.set_input_files(GPX / "roto.gpx"); expect(p.get_by_text("no es un GPX válido")).to_be_visible()
    arch.set_input_files(GPX / "bucle.gpx"); expect(p.get_by_label("Nombre")).to_have_value("Bucle de prueba")
    p.get_by_label("Fecha").fill("2027-05-09"); p.get_by_label("Hora de salida").fill("22:00"); p.get_by_label("horas").fill("3"); expect(p.locator(".error")).to_have_count(0); foto("6-crear"); p.get_by_role("button", name="Crear evento").click()
    expect(p.locator(".col-listas .ruta")).to_contain_text("Fuente del Pino"); expect(p.locator(".col-listas .ruta li").last).to_contain_text("01:00"); expect(p.locator(".col-listas .ruta li").last).to_contain_text("+1 d")
    # Duplicar, cambiar a un GPX sin altitud y borrar
    p.get_by_role("button", name="Duplicar").click(); expect(p.get_by_label("Nombre")).to_have_value("Bucle de prueba (copia)")
    arch.set_input_files(GPX / "sin-altitud.gpx"); p.get_by_role("button", name="Guardar cambios").click(); expect(p.get_by_text("no trae la altitud")).to_be_visible(); sinDesborde(); foto("7-sin-altitud")
    p.get_by_role("button", name="Borrar").click(); p.get_by_role("dialog").get_by_role("button", name="Borrar").click(); expect(p.locator(".tarjeta")).to_have_count(3)
    # El GPX exportado se puede volver a cargar
    p.goto(URL + "#/nuevo"); p.locator("#f-gpx").set_input_files(baj); expect(p.locator(".subir")).to_contain_text("118,5 km")
    assert not fallos, fallos; print(nombre, "bien"); c.close()
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--use-angle=swiftshader","--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"])
    probar(b, "movil", viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True)
    probar(b, "pequeno", viewport={"width": 360, "height": 740}, color_scheme="light")
    probar(b, "ordenador", viewport={"width": 1360, "height": 900})
    b.close()
