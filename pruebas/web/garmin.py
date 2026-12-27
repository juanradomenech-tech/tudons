"""Salidas traídas de Garmin por el servidor (con el servidor de mentira, VITE_NUBE=local)."""
import base64, json, re, time, pathlib
from playwright.sync_api import sync_playwright, expect
R = pathlib.Path(__file__).parent.parent / "fit-web"; URL = "http://localhost:4173/#/"; expect.set_options(timeout=20000)
b64 = lambda f: base64.b64encode((R / f).read_bytes()).decode(); hoy = int(time.time() * 1000); dia = 864e5; DESDE = time.strftime('%Y-%m-%d', time.localtime(time.time() - 60 * 86400)); HOY = time.strftime('%Y-%m-%d')
nube = {"usuarios": {"u1": {"nombre": "Ana", "condiciones": 1}}, "garmin": {"u1": {"estado": {"ultima": hoy, "completo": True, "total": 6}, "salidas": {"11": {"nombre": "A", "inicio": hoy - 2 * dia, "fit": True}, "12": {"nombre": "B", "inicio": hoy - 3 * dia, "fit": True}, "13": {"nombre": "Vieja", "inicio": hoy - 200 * dia, "fit": True}, "14": {"nombre": "Mala", "inicio": hoy - 4 * dia, "fit": True}, "15": {"nombre": "Sin", "inicio": hoy, "fit": False}}}},
        "garminFit": {"u1": {"11": b64("garmin.zip"), "12": b64("rodillo.fit"), "13": b64("anterior.fit"), "14": b64("roto.fit")}}}
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []; c = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": 360, "height": 740}); p = c.new_page()
    p.on("pageerror", lambda e: fallos.append(str(e))); p.route(re.compile("openfreemap"), lambda r: r.abort())
    p.goto(URL); p.evaluate("([n]) => { localStorage.setItem('tudons-nube', n); sessionStorage.setItem('tudons-sesion', 'u1'); }", [json.dumps(nube)])
    # Una ya importada a mano no se duplica
    p.evaluate("localStorage.setItem('tudons-periodo', '{\"tipo\":\"fechas\",\"a\":\"%s\",\"b\":\"%s\"}')" % (DESDE, HOY)); p.goto(URL + "salidas"); p.locator("input[type=file]").first.set_input_files(R / "garmin.zip")
    expect(p.locator(".tarjeta")).to_have_count(2); expect(p.locator(".garmin")).to_contain_text("Garmin conectado. Última consulta"); p.wait_for_timeout(1500); expect(p.locator(".tarjeta")).to_have_count(2); p.screenshot(path="/tmp/cap/garmin.png", full_page=True)
    # Con un periodo corto se ve lo que falta y se puede cargar todo de una vez
    expect(p.locator(".garmin")).to_contain_text("de 6 actividades de Garmin cargadas"); expect(p.locator(".garmin")).to_contain_text("Falta 1 por llegar"); p.get_by_role("button", name=re.compile("Cargar todas")).click(); expect(p.locator(".garmin")).to_contain_text("3 de 6 actividades"); p.get_by_text("2 no se han podido cargar").click(); expect(p.locator(".garmin")).to_contain_text("Garmin no tiene su archivo"); expect(p.get_by_role("button", name="Volver a intentar")).to_be_visible(); p.screenshot(path="/tmp/cap/garmin-todo.png")
    # Un periodo antiguo carga solo lo suyo, sin pasar por el resto
    VIEJA = time.strftime('%Y-%m-%d', time.localtime(time.time() - 200 * 86400)); p.evaluate("(d) => localStorage.setItem('tudons-periodo', JSON.stringify({ tipo: 'fechas', a: d, b: d }))", VIEJA); p.reload(); p.wait_for_timeout(2500)
    p.evaluate("localStorage.removeItem('tudons-periodo')"); p.reload(); expect(p.locator(".tarjeta")).to_have_count(3)
    # Al elegir más periodo se cargan solas las que faltan
    p.get_by_role("button", name="Todo", exact=True).click(); expect(p.locator(".tarjeta")).to_have_count(3)
    # Una borrada no vuelve
    p.locator(".tarjeta", has_text="Sin recorrido GPS").click(); p.get_by_role("button", name="Borrar").click(); p.get_by_role("dialog").get_by_role("button", name="Borrar").click(); expect(p.locator(".tarjeta")).to_have_count(2); p.reload(); p.wait_for_timeout(2500); expect(p.locator(".tarjeta")).to_have_count(2)
    p.wait_for_function("JSON.parse(localStorage.getItem('tudons-nube')).garminOmitidas?.u1?.[12]")
    p.evaluate("() => { const a = JSON.parse(localStorage.getItem('tudons-nube')); a.garmin.u1.estado.error = 'clave'; localStorage.setItem('tudons-nube', JSON.stringify(a)); }"); p.reload(); expect(p.locator(".garmin")).to_contain_text("La clave de Garmin ha caducado")
    assert not p.evaluate("document.documentElement.scrollWidth > innerWidth"); assert not fallos, fallos; print("garmin bien")
