"""El directo con dos personas. Uso: directo.py [carpeta] [emulador]. Sin «emulador», con el servidor de mentira (VITE_NUBE=local)."""
import sys, re, json, pathlib, urllib.request
from playwright.sync_api import sync_playwright, expect
CAP = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/cap"); CAP.mkdir(exist_ok=True); EMU = "emulador" in sys.argv; URL = "http://localhost:4173/#/"
# Con el emulador: no tiene reCAPTCHA (501), el código equivocado (400), el corte de red y las lecturas denegadas son parte de la prueba.
ESPERADOS = r'status of (501|400)|ERR_INTERNET_DISCONNECTED|permission_denied|unload is not allowed'
expect.set_options(timeout=20000)
def codigo(tel):
    if not EMU: return "123456"
    d = json.load(urllib.request.urlopen("http://127.0.0.1:9099/emulator/v1/projects/demo-tudons/verificationCodes"))["verificationCodes"]
    return [x["code"] for x in d if x["phoneNumber"] == "+34" + tel][-1]
def probar(b, nombre, base, **ctx):
    fallos = []; opc = dict(locale="es-ES", timezone_id="Europe/Madrid", permissions=["clipboard-read", "clipboard-write"], **ctx)
    c1 = b.new_context(**opc); c2 = b.new_context(**opc) if EMU else c1
    def pag(c):
        p = c.new_page(); p.add_init_script("{ const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return String(k).startsWith('tudons-bienvenida-') ? '1' : g.call(this, k); }; }"); p.route(re.compile("openfreemap"), lambda r: r.abort()); p.add_init_script("delete Navigator.prototype.share; window.dicho = []; if (window.speechSynthesis) window.speechSynthesis.speak = (u) => { window.dicho.push(u.text); };")
        p.on("console", lambda m: fallos.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text and not (EMU and re.search(ESPERADOS, m.text)) else None); p.on("pageerror", lambda e: fallos.append(str(e))); return p
    def foto(p, n):
        p.wait_for_timeout(500); assert not p.evaluate("document.documentElement.scrollWidth > innerWidth"), f"{n} se sale de lado"; p.screenshot(path=str(CAP / f"{nombre}-d{n}.png"), full_page=True)
    def entrar(p, tel, quien, malo=False):
        m = p.get_by_label("Número de móvil"); m.fill("912 34 56 78"); p.get_by_role("button", name="Enviar código").click(); expect(p.get_by_text("Escribe un móvil español")).to_be_visible()
        if malo: foto(p, "1-movil")
        m.fill(tel); p.get_by_role("button", name="Enviar código").click(); k = p.get_by_label("Código de 6 cifras"); expect(k).to_be_visible(); ok = codigo(tel)
        if malo: k.fill("000000" if ok != "000000" else "111111"); p.get_by_role("button", name="Entrar").click(); expect(p.get_by_text("El código no es correcto")).to_be_visible(); foto(p, "2-codigo")
        k.fill(ok); p.get_by_role("button", name="Entrar").click(); p.get_by_label("Nombre").fill(quien); p.get_by_role("button", name="Continuar").click(); expect(p.get_by_text("Tienes que aceptar")).to_be_visible(); p.get_by_role("checkbox").first.check(); p.get_by_role("button", name="Continuar").click()
    a = pag(c1); a.goto(URL + "eventos"); a.get_by_role("button", name="Ver con recorridos de ejemplo").click(); a.get_by_text("Marcha de las Torcaces").click(); a.get_by_role("link", name="Compartir en directo").click()
    entrar(a, f"6000000{base}1", "Juanra", True); expect(a.get_by_text("Aún no has empezado")).to_be_visible(); expect(a.get_by_text("Todavía no te sigue nadie").first).to_be_visible(); foto(a, "3-ciclista")
    inv = a.get_by_role("button", name="Invitar a que me sigan"); assert inv.bounding_box()["y"] < a.locator(".chat, .cuerpo").first.bounding_box()["y"]; inv.click(); d = a.get_by_role("dialog"); a.evaluate("window.open = (u) => { window.abierto = u; }")
    d.get_by_role("button", name="Enviar por WhatsApp").click(); assert a.evaluate("window.abierto").startswith("https://wa.me/?text="); d.get_by_role("button", name="Enviar por SMS").click(); assert a.evaluate("window.abierto").startswith("sms:?&body="); expect(d.get_by_role("status")).to_contain_text("Elige a quién"); d.get_by_label("Número de teléfono").fill("123"); d.get_by_role("button", name="Enviar por WhatsApp").click(); expect(d.get_by_role("alert")).to_contain_text("9 cifras"); d.get_by_label("Número de teléfono").fill("600 11 22 33"); d.get_by_role("button", name="Enviar por WhatsApp").click(); wa = a.evaluate("window.abierto"); assert wa.startswith("https://wa.me/34600112233?text=") and "seguir%2F" in wa, wa; expect(d.get_by_role("status")).to_contain_text("+34600112233")
    d.get_by_label("Número de teléfono").fill("+33 6 12 34 56 78"); d.get_by_role("button", name="Enviar por SMS").click(); assert a.evaluate("window.abierto").startswith("sms:+33612345678?&body="); a.wait_for_timeout(300); a.screenshot(path=str(CAP / f"{nombre}-invitar.png"))
    d.get_by_role("button", name="Compartir el enlace de otra forma").click(); expect(d.get_by_text("Enlace copiado")).to_be_visible(); link = re.search(r"http\S+", a.evaluate("navigator.clipboard.readText()")).group(); d.get_by_role("button", name="Cerrar").click()
    # Seguidora: el enlace lleva al evento después de entrar
    s = pag(c2); s.goto(link); entrar(s, f"6000000{base}2", "Marta"); expect(s.get_by_text("Sigues a Juanra")).to_be_visible(); expect(s.get_by_text("Aún no ha salido")).to_be_visible(); expect(a.locator(".gente")).to_contain_text("Marta")
    s.get_by_label("Mensaje", exact=True).fill("¿Dónde te esperamos?"); s.get_by_role("button", name="Enviar").click(); expect(a.locator(".chat")).to_contain_text("¿Dónde te esperamos?"); expect(s.locator(".chat")).not_to_contain_text("Pendiente")
    a.get_by_label("Mensaje", exact=True).fill("En la plaza"); a.keyboard.press("Enter"); expect(s.locator(".chat")).to_contain_text("En la plaza"); expect(s.locator(".chat")).to_contain_text("(ciclista)")
    # Sin cobertura: el mensaje espera y llega una sola vez
    if EMU:
        c2.set_offline(True); s.get_by_label("Mensaje", exact=True).fill("Escrito sin cobertura"); s.get_by_role("button", name="Enviar").click(); expect(s.locator(".chat")).to_contain_text("Pendiente de enviar"); c2.set_offline(False); expect(a.locator(".chat li", has_text="Escrito sin cobertura")).to_have_count(1, timeout=60000)
    # En marcha
    expect(a.get_by_label("Avisar de beber y comer")).to_be_checked(); expect(a.get_by_label("Decirlos en voz alta")).not_to_be_checked(); a.get_by_label("Decirlos en voz alta").check(); a.get_by_role("button", name="Probar la voz").click(); a.wait_for_function("window.dicho.length === 1"); expect(s.locator(".av-ruta")).to_have_count(0)
    a.get_by_role("button", name="Probar con un ciclista simulado").click(); expect(s.locator(".estado")).to_have_text("En marcha"); expect(s.locator(".vivo")).to_contain_text("Llega a meta"); expect(s.locator(".chat")).to_contain_text("Prueba con una posición inventada")
    expect(a.get_by_text("Mientras te mueves")).to_be_visible(); expect(a.get_by_label("Mensaje", exact=True)).to_have_count(0); a.get_by_role("button", name="Todo bien").click(); expect(s.locator(".chat")).to_contain_text("Todo bien")
    a.get_by_role("button", name="Necesito ayuda").click(); d = a.get_by_role("dialog"); expect(d).to_contain_text("No sustituye al 112"); d.get_by_role("button", name="Avisar").click(); expect(s.locator(".chat .ayuda")).to_contain_text("Ver dónde está"); foto(s, "4-seguidora"); foto(a, "5-en-marcha")
    expect(s.locator(".chat")).to_contain_text("Ha pasado por Collado del Enebro", timeout=60000); expect(s.locator(".chat")).to_contain_text("de su objetivo")
    av = a.locator(".paso-av"); expect(av).to_contain_text("objetivo era"); expect(a.locator(".vivo")).to_contain_text("tu objetivo"); expect(a.locator(".r-txt", has_text="Collado del Enebro").first).to_contain_text("Pasaste a las"); expect(s.locator(".paso-av")).to_have_count(0); av.scroll_into_view_if_needed(); foto(a, "aviso")
    a.wait_for_function("dicho.some((x) => /Collado del Enebro.*(por (detrás|delante)|Clavado)/.test(x)) && dicho.some((x) => /^Bebe/.test(x))"); dicho = a.evaluate("dicho"); assert not any(re.search("NaN|undefined|null", x) for x in dicho), dicho; print(dicho[:6])
    a.get_by_role("button", name="Terminar").click(); expect(s.locator(".estado")).to_have_text("Ha terminado")
    # Moderación y salida
    s.locator(".chat li", has_text="En la plaza").get_by_role("button").click(); s.get_by_role("dialog").get_by_role("button", name="Denunciar").click(); expect(s.get_by_text("Lo revisaremos")).to_be_visible()
    a.locator(".chat li", has_text="¿Dónde te esperamos?").get_by_role("button").click(); a.get_by_role("dialog").get_by_role("button", name="Borrar mensaje").click(); expect(s.locator(".chat")).not_to_contain_text("¿Dónde te esperamos?")
    s.goto(URL); expect(s.locator(".seguidos")).to_contain_text("Juanra"); s.locator(".seguidos a").click(); expect(s.get_by_text("Sigues a Juanra")).to_be_visible()
    a.locator(".gente").get_by_role("button", name="Quitar").click(); a.get_by_role("dialog").get_by_role("button", name="Quitar").click(); expect(a.get_by_text("Todavía no te sigue nadie").first).to_be_visible()
    if EMU: # solo el servidor real aplica permisos
        expect(s.get_by_text("no tienes acceso")).to_be_visible(); s.goto(URL); s.goto(link); expect(s.get_by_text("Este enlace ya no sirve")).to_be_visible(); s.goto(URL.replace("#/", "#/perfil")); s.reload()
    else: s.goto(URL + "perfil")
    expect(s.get_by_text("Has entrado como Marta")).to_be_visible(); s.get_by_role("button", name="Borrar mi cuenta").click(); s.get_by_role("dialog").get_by_role("button", name="Borrar").click(); expect(s.get_by_role("button", name="Continuar con Google")).to_be_visible(); foto(s, "6-perfil")
    a.get_by_role("button", name="Dejar de compartir").click(); a.get_by_role("dialog").get_by_role("button", name="Borrar").click(); a.get_by_text("Marcha de las Torcaces").click(); expect(a.get_by_role("link", name="Compartir en directo")).to_be_visible()
    a.goto(URL + "legal"); expect(a.get_by_text("Quién responde")).to_be_visible(); foto(a, "7-legal")
    assert not fallos, fallos; print(nombre, "bien"); c1.close(); c2.close() if EMU else None
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--use-angle=swiftshader", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"])
    probar(b, "movil", 1, viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True)
    probar(b, "pequeno", 2, viewport={"width": 360, "height": 740})
    probar(b, "ordenador", 3, viewport={"width": 1360, "height": 900})
    b.close()
