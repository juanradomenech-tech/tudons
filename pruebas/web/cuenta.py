"""Registro y datos guardados en la cuenta, con varios dispositivos. Uso: cuenta.py [carpeta] [emulador]."""
import json, pathlib, re, sys, urllib.request
from playwright.sync_api import sync_playwright, expect
CAP = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/cap"); CAP.mkdir(exist_ok=True); EMU = "emulador" in sys.argv; URL = "http://localhost:4173/#/"; R = pathlib.Path(__file__).parent.parent; F = R / "fit-web"
expect.set_options(timeout=25000); CLAVE = "prueba-tudons-1"
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []; pags = []; avisos = []
    def disp(ancho=390):
        p = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": ancho, "height": 800}).new_page(); p.route(re.compile("openfreemap"), lambda r: r.abort()); p.on("pageerror", lambda e: fallos.append(str(e))); p.on('console', lambda m: avisos.append(m.text) if m.type == 'error' else None); pags.append(p); p.goto(URL + "eventos"); return p
    def pasar(a, c):  # con el servidor de mentira, lleva «la nube» de un navegador a otro
        if EMU: return
        d = a.evaluate("() => Object.fromEntries(['tudons-nube','tudons-correos','tudons-accesos'].map(k => [k, localStorage.getItem(k)]))"); c.evaluate("d => { for (const k in d) if (d[k]) localStorage.setItem(k, d[k]); }", d)
    def foto(p, n): p.wait_for_timeout(400); assert not p.evaluate("document.documentElement.scrollWidth > innerWidth"), n; p.screenshot(path=str(CAP / f"cuenta-{n}.png"), full_page=True)
    def ir(p, r): p.goto(URL); p.goto(URL + r)
    def guardado(p): ir(p, "perfil"); p.wait_for_timeout(1800); expect(p.get_by_text("Todo guardado en tu cuenta")).to_be_visible()
    def correo(p, c, k, crear=False):
        ir(p, "entrar")
        if crear: p.get_by_role("button", name="Crear una cuenta").click()
        p.get_by_label("Correo electrónico").fill(c); p.locator("input[type=password]").fill(k); p.get_by_role("button", name="Crear cuenta" if crear else "Entrar", exact=True).click()
    def cierra(p): p.get_by_role("button", name="Ahora no").click(); ir(p, "perfil")  # recién registrado: la bienvenida sale también en su otro aparato
    def nombre(p, n, datos=True):
        p.get_by_label("Nombre").fill(n); p.get_by_role("checkbox").nth(0).check()
        if datos: p.get_by_role("checkbox").nth(1).check()
        p.get_by_role("button", name="Continuar").click(); d = p.get_by_role("dialog", name="Primer paso: conecta tus aparatos"); expect(d).to_contain_text(n); expect(d.get_by_role("link")).to_have_count(4); foto(p, "bienvenida"); p.wait_for_timeout(300); p.screenshot(path=str(CAP / "bienvenida.png"))
        d.get_by_role("link", name="WHOOP").click(); w = p.locator(".conector[data-ver]"); expect(w).to_contain_text("WHOOP"); expect(w).to_be_in_viewport(); p.wait_for_timeout(500); p.screenshot(path=str(CAP / "bienvenida-2.png")); ir(p, ""); expect(d).to_be_visible(); d.get_by_role("button", name="Ahora no").click(); expect(d).to_have_count(0); p.reload(); expect(p.get_by_role("heading", name="Tu estado")).to_be_visible(); p.wait_for_timeout(1200); expect(d).to_have_count(0); ir(p, "perfil"); expect(p.get_by_text(f"Has entrado como {n}")).to_be_visible()
    def importar(p, *f): ir(p, "salidas"); p.locator("input[type=file]").first.set_input_files([F / x for x in f]); expect(p.locator(".resultados li")).to_have_count(len(f))
    try:
        # Dispositivo A: datos antes de registrarse
        a = disp(360); expect(a.get_by_text("Guarda tus datos en tu cuenta")).to_be_visible(); foto(a, "0-inicio"); importar(a, "garmin.zip")
        ir(a, "nuevo"); a.locator("#f-gpx").set_input_files(R / "gpx" / "bucle.gpx"); a.locator("#f-nombre").fill("Mi marcha"); a.get_by_label("Fecha").fill("2027-05-02"); a.get_by_label("Hora de salida").fill("08:00"); a.get_by_role("button", name="Crear evento").click(); expect(a.locator("h1")).to_have_text("Mi marcha")
        ir(a, "perfil"); a.get_by_label("Peso").fill("70,5"); a.get_by_role("button", name="Guardar", exact=True).click(); expect(a.get_by_text("Guardado.", exact=True)).to_be_visible()
        correo(a, "mal", CLAVE, True); expect(a.get_by_text("Escribe un correo válido.")).to_be_visible(); correo(a, "ana@example.com", "corta", True); expect(a.get_by_text("La contraseña debe tener")).to_be_visible(); foto(a, "1-registro")
        correo(a, "ana@example.com", CLAVE, True); foto(a, "2-nombre"); nombre(a, "Ana"); guardado(a); foto(a, "3-perfil")
        # Dispositivo B: entra y lo ve todo
        c = disp(); pasar(a, c); correo(c, "ana@example.com", "otra-clave-mala"); expect(c.get_by_text("El correo o la contraseña no son correctos.")).to_be_visible(); correo(c, "ana@example.com", CLAVE); expect(c.get_by_role("dialog", name="Primer paso")).to_be_visible(); cierra(c); expect(c.get_by_text("Has entrado como Ana")).to_be_visible()
        expect(c.get_by_label("Peso")).to_have_value("70,5"); ir(c, "eventos"); expect(c.locator(".tarjeta")).to_contain_text("Mi marcha"); ir(c, "salidas"); expect(c.locator(".tarjeta")).to_have_count(1); c.locator(".tarjeta").click(); expect(c.locator(".cab")).to_contain_text("Vatios medios")
        # Con el evento abierto en B, un punto añadido en A aparece sin recargar
        ir(c, "eventos"); c.locator(".tarjeta a, a.tarjeta").first.click(); expect(c.locator("h1")).to_have_text("Mi marcha"); ir(a, "eventos"); a.locator(".tarjeta a, a.tarjeta").first.click(); a.get_by_role("button", name="Añadir punto").click(); d0 = a.get_by_role("dialog"); d0.get_by_label("Nombre").fill("Fuente nueva"); d0.get_by_label("Kilómetro").fill("1"); d0.get_by_role("button", name="Guardar").click(); expect(a.locator(".col-listas .ruta")).to_contain_text("Fuente nueva"); a.wait_for_timeout(2500); pasar(a, c)
        if not EMU: c.evaluate("dispatchEvent(new StorageEvent('storage', { key: 'tudons-nube' }))")
        expect(c.locator(".col-listas .ruta")).to_contain_text("Fuente nueva"); ir(c, "salidas"); c.locator(".tarjeta").click(); expect(c.locator(".cab")).to_contain_text("Vatios medios"); c.locator(".nota").get_by_role("button", name="8", exact=True).click(); c.locator(".nota").get_by_role("button", name="Muy bien").click(); c.wait_for_timeout(3000)
        # Cambios en B: renombra, borra el evento y añade el reloj. A los recibe.
        c.get_by_role("button", name="Cambiar nombre").click(); c.get_by_role("textbox", name="Nombre").fill("Con Marta"); c.get_by_role("dialog").get_by_role("button", name="Guardar").click(); expect(c.locator("h1")).to_have_text("Con Marta")
        ir(c, "eventos"); c.locator(".tarjeta").click(); c.get_by_role("button", name="Borrar", exact=True).click(); c.get_by_role("dialog").get_by_role("button", name="Borrar").click(); expect(c.get_by_text("Todavía no tienes eventos")).to_be_visible(); importar(c, "reloj.fit"); guardado(c)
        pasar(c, a); a.reload(); guardado(a); ir(a, "eventos"); expect(a.locator(".tarjeta")).to_have_count(0); ir(a, "salidas"); expect(a.locator(".tarjeta")).to_have_count(1); expect(a.locator(".tarjeta")).to_contain_text("Con Marta"); a.locator(".tarjeta").click(); expect(a.locator(".fuentes li")).to_have_count(2); expect(a.locator(".nota").get_by_role("button", name="8", exact=True)).to_have_attribute("aria-pressed", "true"); expect(a.locator(".nota").get_by_role("button", name="Muy bien")).to_have_attribute("aria-pressed", "true")
        # Dispositivo C: ya tenía la misma salida y otra más. Se unen sin duplicar.
        d = disp(); importar(d, "reloj.fit", "rodillo.fit"); pasar(a, d); correo(d, "ana@example.com", CLAVE); cierra(d); expect(d.get_by_text("Has entrado como Ana")).to_be_visible(); guardado(d); ir(d, "salidas"); expect(d.locator(".tarjeta")).to_have_count(2); pasar(d, a); a.reload(); guardado(a); ir(a, "salidas"); expect(a.locator(".tarjeta")).to_have_count(2)
        # Otra forma de entrar en la misma cuenta
        ir(d, "perfil"); d.get_by_role("button", name="Añadir Móvil").click(); g = d.get_by_role("dialog"); g.get_by_label("Número de móvil").fill("600000077"); g.get_by_role("button", name="Enviar código").click(); g.get_by_label("Código de 6 cifras").wait_for()
        cod = "123456" if not EMU else [x["code"] for x in json.load(urllib.request.urlopen("http://127.0.0.1:9099/emulator/v1/projects/demo-tudons/verificationCodes"))["verificationCodes"] if x["phoneNumber"] == "+34600000077"][-1]
        g.get_by_label("Código de 6 cifras").fill(cod); g.get_by_role("button", name="Entrar").click(); expect(d.locator(".accesos")).to_contain_text("+34600000077")
        # Al cerrar sesión no queda nada para la siguiente persona
        d.get_by_role("button", name="Cerrar sesión").click(); d.get_by_role("dialog").get_by_role("button", name="Cerrar sesión").click(); expect(d.get_by_role("button", name="Continuar con Google")).to_be_visible(); ir(d, "salidas"); expect(d.get_by_text("Todavía no tienes salidas")).to_be_visible()
        correo(d, "eva@example.com", CLAVE, True); nombre(d, "Eva", False); expect(d.get_by_text("Tus datos están solo en este dispositivo.")).to_be_visible(); ir(d, "salidas"); expect(d.get_by_text("Todavía no tienes salidas")).to_be_visible(); expect(d.get_by_role("button", name="Sí, guardarlos")).to_be_visible()
        if not EMU:
            ir(d, "perfil"); d.get_by_role("button", name="Cerrar sesión").click(); expect(d.get_by_role("button", name="Continuar con Google")).to_be_visible(); ir(d, "entrar"); d.get_by_role("button", name="Continuar con Google").click(); nombre(d, "Gema"); expect(d.locator(".accesos")).to_contain_text("ana@example.com")
        # Retirar los datos de la cuenta los deja en el dispositivo
        ir(a, "perfil"); a.get_by_role("button", name="Dejar de guardar en la cuenta").click(); a.get_by_role("dialog").get_by_role("button", name="Borrar de la cuenta").click(); expect(a.get_by_text("Tus datos están solo en este dispositivo.")).to_be_visible(); ir(a, "salidas"); expect(a.locator(".tarjeta")).to_have_count(2)
        if not EMU: assert "cuenta" not in a.evaluate("Object.keys(JSON.parse(localStorage.getItem('tudons-nube'))).filter(k => k.startsWith('cuenta') && Object.keys(JSON.parse(localStorage.getItem('tudons-nube'))[k]).some(u => u.includes('ana'))).join()")
        assert not fallos, fallos; print("cuenta bien")
    except BaseException:
        for q in pags: print('PÁGINA', q.url, repr(q.locator('body').inner_text()[:500]))
        print('CONSOLA', fallos, avisos); raise
