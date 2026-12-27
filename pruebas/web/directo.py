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
        p = c.new_page(); p.route(re.compile("openfreemap"), lambda r: r.abort()); p.add_init_script("delete Navigator.prototype.share")
        p.on("console", lambda m: fallos.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text and not (EMU and re.search(ESPERADOS, m.text)) else None); p.on("pageerror", lambda e: fallos.append(str(e))); return p
    def foto(p, n):
        p.wait_for_timeout(500); assert not p.evaluate("document.documentElement.scrollWidth > innerWidth"), f"{n} se sale de lado"; p.screenshot(path=str(CAP / f"{nombre}-d{n}.png"), full_page=True)
    def entrar(p, tel, quien, malo=False):
        m = p.get_by_label("Número de móvil"); m.fill("912 34 56 78"); p.get_by_role("button", name="Enviar código").click(); expect(p.get_by_text("Escribe un móvil español")).to_be_visible()
        if malo: foto(p, "1-movil")
        m.fill(tel); p.get_by_role("button", name="Enviar código").click(); k = p.get_by_label("Código de 6 cifras"); expect(k).to_be_visible(); ok = codigo(tel)
        if malo: k.fill("000000" if ok != "000000" else "111111"); p.get_by_role("button", name="Entrar").click(); expect(p.get_by_text("El código no es correcto")).to_be_visible(); foto(p, "2-codigo")
        k.fill(ok); p.get_by_role("button", name="Entrar").click(); p.get_by_label("Nombre").fill(quien); p.get_by_role("button", name="Continuar").click(); expect(p.get_by_text("Tienes que aceptar")).to_be_visible(); p.get_by_role("checkbox").first.check(); p.get_by_role("button", name="Continuar").click()
    a = pag(c1); a.goto(URL); a.get_by_role("button", name="Ver con recorridos de ejemplo").click(); a.get_by_text("Marcha de las Torcaces").click(); a.get_by_role("link", name="Compartir en directo").click()
    entrar(a, f"6000000{base}1", "Juanra", True); expect(a.get_by_text("Aún no has empezado")).to_be_visible(); expect(a.get_by_text("Todavía no te sigue nadie")).to_be_visible(); foto(a, "3-ciclista")
    a.get_by_role("button", name="Invitar").click(); expect(a.get_by_text("Enlace copiado")).to_be_visible(); link = re.search(r"http\S+", a.evaluate("navigator.clipboard.readText()")).group()
    # Seguidora: el enlace lleva al evento después de entrar
    s = pag(c2); s.goto(link); entrar(s, f"6000000{base}2", "Marta"); expect(s.get_by_text("Sigues a Juanra")).to_be_visible(); expect(s.get_by_text("Aún no ha salido")).to_be_visible(); expect(a.locator(".gente")).to_contain_text("Marta")
    s.get_by_label("Mensaje", exact=True).fill("¿Dónde te esperamos?"); s.get_by_role("button", name="Enviar").click(); expect(a.locator(".chat")).to_contain_text("¿Dónde te esperamos?"); expect(s.locator(".chat")).not_to_contain_text("Pendiente")
    a.get_by_label("Mensaje", exact=True).fill("En la plaza"); a.keyboard.press("Enter"); expect(s.locator(".chat")).to_contain_text("En la plaza"); expect(s.locator(".chat")).to_contain_text("(ciclista)")
    # Sin cobertura: el mensaje espera y llega una sola vez
    if EMU:
        c2.set_offline(True); s.get_by_label("Mensaje", exact=True).fill("Escrito sin cobertura"); s.get_by_role("button", name="Enviar").click(); expect(s.locator(".chat")).to_contain_text("Pendiente de enviar"); c2.set_offline(False); expect(a.locator(".chat li", has_text="Escrito sin cobertura")).to_have_count(1, timeout=60000)
    # En marcha
    a.get_by_role("button", name="Probar con un ciclista simulado").click(); expect(s.locator(".estado")).to_have_text("En marcha"); expect(s.locator(".vivo")).to_contain_text("Llega a meta"); expect(s.locator(".chat")).to_contain_text("Prueba con una posición inventada")
    expect(a.get_by_text("Mientras te mueves")).to_be_visible(); expect(a.get_by_label("Mensaje", exact=True)).to_have_count(0); a.get_by_role("button", name="Todo bien").click(); expect(s.locator(".chat")).to_contain_text("Todo bien")
    a.get_by_role("button", name="Necesito ayuda").click(); d = a.get_by_role("dialog"); expect(d).to_contain_text("No sustituye al 112"); d.get_by_role("button", name="Avisar").click(); expect(s.locator(".chat .ayuda")).to_contain_text("Ver dónde está"); foto(s, "4-seguidora"); foto(a, "5-en-marcha")
    expect(s.locator(".chat")).to_contain_text("Ha pasado por Collado del Enebro", timeout=60000)
    a.get_by_role("button", name="Terminar").click(); expect(s.locator(".estado")).to_have_text("Ha terminado")
    # Moderación y salida
    s.locator(".chat li", has_text="En la plaza").get_by_role("button").click(); s.get_by_role("dialog").get_by_role("button", name="Denunciar").click(); expect(s.get_by_text("Lo revisaremos")).to_be_visible()
    a.locator(".chat li", has_text="¿Dónde te esperamos?").get_by_role("button").click(); a.get_by_role("dialog").get_by_role("button", name="Borrar mensaje").click(); expect(s.locator(".chat")).not_to_contain_text("¿Dónde te esperamos?")
    s.goto(URL); expect(s.locator(".seguidos")).to_contain_text("Juanra"); s.locator(".seguidos a").click(); expect(s.get_by_text("Sigues a Juanra")).to_be_visible()
    a.locator(".gente").get_by_role("button", name="Quitar").click(); a.get_by_role("dialog").get_by_role("button", name="Quitar").click(); expect(a.get_by_text("Todavía no te sigue nadie")).to_be_visible()
    if EMU: # solo el servidor real aplica permisos
        expect(s.get_by_text("no tienes acceso")).to_be_visible(); s.goto(URL); s.goto(link); expect(s.get_by_text("Este enlace ya no sirve")).to_be_visible(); s.goto(URL.replace("#/", "#/perfil")); s.reload()
    else: s.goto(URL + "perfil")
    expect(s.get_by_text("Has entrado como Marta")).to_be_visible(); s.get_by_role("button", name="Borrar mi cuenta").click(); s.get_by_role("dialog").get_by_role("button", name="Borrar").click(); expect(s.get_by_role("link", name="Entrar o registrarme")).to_be_visible(); foto(s, "6-perfil")
    a.get_by_role("button", name="Dejar de compartir").click(); a.get_by_role("dialog").get_by_role("button", name="Borrar").click(); a.get_by_text("Marcha de las Torcaces").click(); expect(a.get_by_role("link", name="Compartir en directo")).to_be_visible()
    a.goto(URL + "legal"); expect(a.get_by_text("Quién responde")).to_be_visible(); foto(a, "7-legal")
    assert not fallos, fallos; print(nombre, "bien"); c1.close(); c2.close() if EMU else None
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--use-angle=swiftshader", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"])
    probar(b, "movil", 1, viewport={"width": 390, "height": 844}, device_scale_factor=2, has_touch=True)
    probar(b, "pequeno", 2, viewport={"width": 360, "height": 740})
    probar(b, "ordenador", 3, viewport={"width": 1360, "height": 900})
    b.close()
