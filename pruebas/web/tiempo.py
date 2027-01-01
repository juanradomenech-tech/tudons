"""El tiempo en la portada (npm run build). Uso: tiempo.py CARPETA [puerto]"""
import sys, json, re, math, datetime as dt
from playwright.sync_api import sync_playwright, expect
URL = "http://localhost:" + (sys.argv[2] if len(sys.argv) > 2 else "4173") + "/"; expect.set_options(timeout=15000); pedidas = []
def previ(r):
    pedidas.append(r.request.url); h0 = dt.datetime.now(dt.timezone.utc).replace(minute=0, second=0, microsecond=0); l = []
    fin = (h0 + dt.timedelta(hours=60)).replace(hour=13); ts = []; t = h0
    while t < h0 + dt.timedelta(days=9): ts.append(t); t += dt.timedelta(hours=1 if t < fin else 6)
    for t in ts:
        h = (t.hour + 1) % 24; n = (t.date() - h0.date()).days; noche = "_night" if h < 8 or h > 17 else "_day"; llueve = n == 1 and 11 <= h <= 15; k = "next_1_hours" if t < fin else "next_6_hours"
        l.append({"time": t.strftime("%Y-%m-%dT%H:%M:%SZ"), "data": {"instant": {"details": {"air_temperature": round(9 + 6 * math.sin((h - 8) / 24 * 6.28) + n * .4, 1), "wind_speed": 12 if n == 2 and h > 10 else 2 + h / 12, "wind_from_direction": (h * 20 + 200) % 360, **({"ultraviolet_index_clear_sky": round(max(0, 7.6 * math.sin((h - 8) / 10 * 3.1416)) if 8 <= h <= 18 else 0, 1)} if t < fin else {})}}, k: {"summary": {"symbol_code": "lightrain" if llueve else ["clearsky", "partlycloudy", "clearsky", "cloudy"][n % 4] + (noche if n % 4 != 3 else "")}, "details": {"precipitation_amount": 0.7 if llueve else 0}}}})
    r.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin": "*"}, body=json.dumps({"properties": {"timeseries": l}}))
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []
    for n, w, tema in (("movil", 393, "noche"), ("pequeno", 320, "dia"), ("pc", 1280, "dia")):
        c = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": w, "height": 900}, device_scale_factor=2, has_touch=w < 800, geolocation={"latitude": 40.41678, "longitude": -3.70379}); p = c.new_page(); p.on("pageerror", lambda e: fallos.append(str(e))); p.route(re.compile("api.met.no"), previ); p.route(re.compile("openfreemap"), lambda r: r.abort()); pedidas.clear()
        ancho = lambda: p.evaluate("document.documentElement.scrollWidth > innerWidth")
        p.goto(URL); p.evaluate("(t) => localStorage.setItem('tudons-tema', t)", tema); p.reload(); ti = p.locator(".ti"); expect(ti.get_by_role("button", name="Usar mi ubicación")).to_be_visible(); assert not pedidas and not ancho()
        ti.get_by_role("button", name="Usar mi ubicación").click(); expect(ti.locator(".error")).to_contain_text("no tiene permiso")
        c.grant_permissions(["geolocation"]); ti.get_by_role("button", name="Usar mi ubicación").click(); expect(ti).to_contain_text("Donde estás ahora"); expect(ti.locator(".ti-d button").first).to_be_visible(); assert all("lat=40.420&lon=-3.700" in x for x in pedidas), pedidas
        k = ti.locator(".ti-d button").count(); assert k >= 7, k; assert not ancho(); assert "NaN" not in ti.inner_html() and "undefined" not in ti.inner_html()
        ti.scroll_into_view_if_needed(); p.add_style_tag(content=".menu,.pre-b,.barra{visibility:hidden}"); p.wait_for_timeout(300); ti.screenshot(path=f"{sys.argv[1]}/ti-{n}-hoy.png"); expect(ti.locator(".franja")).to_contain_text("Ahora"); expect(ti.locator(".franja")).to_contain_text("00:00"); print(n, k, ti.locator(".ti-r").inner_text())
        man = ti.get_by_role("button", name="Lluvia"); man.click(); expect(ti.locator(".ti-a")).to_contain_text("chubasquero"); expect(ti.locator(".ti-r")).to_contain_text("Lluvia: 3,5 mm"); g = ti.locator(".franja > svg"); g.scroll_into_view_if_needed(); q = g.bounding_box()
        if w < 800: p.touchscreen.tap(q["x"] + q["width"] / 2, q["y"] + 60)
        else: p.mouse.move(q["x"] + q["width"] / 2, q["y"] + 60)
        expect(ti.locator(".ti-r")).to_contain_text("A las 14:00"); expect(ti.locator(".ti-r")).to_contain_text("UV 7"); expect(ti.locator(".ti-a .alerta")).to_have_count(2); ti.screenshot(path=f"{sys.argv[1]}/ti-{n}-man.png")
        expect(ti.locator(".ti-d .alerta")).to_have_count(1); ti.locator(".ti-d button").nth(2).click(); expect(ti.locator(".ti-a")).to_contain_text("Demasiado viento"); ti.screenshot(path=f"{sys.argv[1]}/ti-{n}-viento.png"); 
        # Ningún rótulo pisa a otro, tampoco el día que mezcla datos cada hora y cada seis
        for j in range(k):
            ti.locator(".ti-d button").nth(j).click(); p.wait_for_timeout(60); mal = ti.evaluate("(e) => { const r = []; for (const c of ['.me-ho', '.uv', '.me-mm', '.fr-v', '.me-g']) { const b = [...e.querySelectorAll('.franja ' + c)].map((x) => x.getBoundingClientRect()).sort((a, z) => a.left - z.left); b.forEach((x, i) => { if (i && x.left - b[i - 1].right < 4) r.push([c, Math.round(x.left - b[i - 1].right)]); }); } return r; }"); assert not mal, (n, j, mal)
            if "cada seis" in ti.inner_text() and "Desde las" in ti.inner_text(): ti.screenshot(path=f"{sys.argv[1]}/ti-{n}-mixto.png")
        ti.locator(".ti-d button").last.click(); expect(ti).to_contain_text("cada seis horas"); expect(ti).to_contain_text("altura del sol"); assert not ancho(); ti.screenshot(path=f"{sys.argv[1]}/ti-{n}-fin.png")
        p.reload(); expect(ti).to_contain_text("Donde estás ahora"); expect(ti.get_by_role("button", name="Usar mi ubicación")).to_have_count(0); c.close()
    print("tiempo bien", fallos); assert not fallos
