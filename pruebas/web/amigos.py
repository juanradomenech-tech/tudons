"""Recomendar Tudons con el servidor de mentira: Ana invita, Eva llega por el enlace, importa una salida y Ana gana su mes. Uso: amigos.py [carpeta]."""
import json, pathlib, re, sys
from playwright.sync_api import sync_playwright, expect
CAP = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/cap"); URL = "http://localhost:4173/#/"; F = pathlib.Path(__file__).parent.parent / "fit-web"; expect.set_options(timeout=10000)
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []
    for an, tema in ((393, "noche"), (320, "dia"), (1280, "dia")):
        c = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": an, "height": 850}, device_scale_factor=2); c.route(re.compile("met.no|openfreemap"), lambda r: r.abort())
        def pag(): p = c.new_page(); p.on("pageerror", lambda e: fallos.append(str(e))); return p
        def ir(p, r): p.goto("about:blank"); p.goto(URL + r); p.wait_for_timeout(400)
        def foto(p, n, s=None): assert not p.evaluate("document.documentElement.scrollWidth > innerWidth"), (an, n); (p.locator(s) if s else p).screenshot(path=str(CAP / f"ami-{an}-{n}.png"))
        def srv(p, x): p.evaluate("(x) => { const a = JSON.parse(localStorage.getItem('tudons-nube') ?? '{}'); a.ajustes = { ...a.ajustes, ...x }; localStorage.setItem('tudons-nube', JSON.stringify(a)); }", x)
        def nombre(p, n): p.get_by_label("Nombre", exact=True).fill(n); p.get_by_role("checkbox").nth(0).check(); p.get_by_role("button", name="Continuar").click()
        a = pag(); ir(a, "entrar"); a.evaluate("(t) => localStorage.setItem('tudons-tema', t)", tema); a.reload(); a.get_by_role("button", name="Google").click(); expect(a.get_by_text("Código de un amigo")).to_have_count(0); nombre(a, "Ana Gil"); ir(a, "perfil"); expect(a.locator(".cuenta").first).to_be_visible(); expect(a.locator("#amigos")).to_have_count(0)  # apagado, no se ve
        srv(a, {"amigos": True, "suscripcion": {"activa": True, "desde": 1}}); ir(a, "perfil"); expect(a.locator(".amigos-c b")).to_have_text("ANA222"); foto(a, "perfil", "#amigos"); a.get_by_role("button", name="Invitar", exact=True).click(); expect(a.get_by_role("dialog")).to_be_visible(); foto(a, "invitar"); a.keyboard.press("Escape")
        e = pag(); ir(e, "amigo/mal"); expect(e.get_by_text("Ese código no existe")).to_be_visible(); ir(e, "amigo/ana222"); expect(e.get_by_text("30 días gratis con todo")).to_be_visible(); foto(e, "llega"); e.get_by_role("link", name="Entrar o registrarme").click()
        e.get_by_role("button", name="No tengo", exact=False).or_(e.get_by_role("button", name="Crear una cuenta")).first.click(); e.get_by_label("Correo electrónico").fill("eva@example.com"); e.get_by_label(re.compile("Contraseña")).fill("clave-larga-1"); e.get_by_role("button", name="Crear cuenta").click()
        k = e.get_by_label(re.compile("Código de un amigo")); expect(k).to_have_value("ANA222"); foto(e, "alta"); k.fill("ZZZZZZ"); nombre(e, "Eva Ruiz"); expect(e.get_by_role("alert")).to_contain_text("no existe"); k.fill("ana-222"); e.get_by_role("button", name="Continuar").click(); expect(e.get_by_text("Código de un amigo")).to_have_count(0)
        e.wait_for_timeout(800); ir(e, "perfil"); expect(e.locator("#amigos")).to_contain_text("Te ha invitado Ana."); assert e.evaluate("localStorage.getItem('tudons-amigo')") is None
        ir(e, "salidas"); e.locator("input[type=file]").first.set_input_files(F / "reloj.fit"); expect(e.locator(".tarjeta")).to_have_count(1); e.wait_for_timeout(900); ir(e, "perfil"); expect(e.locator("#amigos")).to_be_visible(); expect(e.get_by_text("Te ha invitado Ana")).to_have_count(0)
        ir(a, ""); a.wait_for_timeout(700); q = a.get_by_role("button", name="Ahora no"); q.count() and q.first.click(); v = a.locator(".amigos-av"); expect(v).to_contain_text("Eva ya usa Tudons gracias a ti. Has ganado 30 días gratis."); foto(a, "aviso"); v.get_by_role("button").click(); expect(v).to_have_count(0); a.wait_for_timeout(200); a.reload(); a.wait_for_timeout(700); expect(v).to_have_count(0)
        ir(a, "perfil"); expect(a.locator("#amigos")).to_contain_text("Has ganado 1 mes"); expect(a.locator("#suscripcion")).to_contain_text("60 días gratis"); foto(a, "ganado", "#amigos"); ir(a, "amigo/ANA222"); expect(a.get_by_text("Ya tienes cuenta")).to_be_visible(); c.close(); print(an, "bien")
    assert not fallos, fallos; print("amigos: bien")
