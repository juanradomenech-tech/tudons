"""Dibujar un recorrido en el mapa y crear el evento, con BRouter y el buscador simulados (npm run build). Uso: trazar.py [carpeta]."""
import json, pathlib, re, sys, urllib.parse
from playwright.sync_api import sync_playwright, expect
CAP = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/cap"); CAP.mkdir(exist_ok=True); U = "http://localhost:4173/#/"; expect.set_options(timeout=15000); H = {"Access-Control-Allow-Origin": "*"}
with sync_playwright() as pw:
    b = (pw.webkit if "webkit" in sys.argv else pw.chromium).launch(); fallos = []
    for n, w, h in [("movil", 393, 852), ("pequeno", 320, 600), ("ordenador", 1280, 860)]:
        p = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": w, "height": h}, is_mobile=w < 700, has_touch=w < 700).new_page(); p.on("pageerror", lambda e: fallos.append(str(e))); p.route(re.compile("openfreemap"), lambda r: r.abort()); est = {"mal": 0, "n": 0, "urls": [], "caido": False, "reserva": 0}
        def linea(a, z): return [[a[0] + (z[0] - a[0]) * i / 40, a[1] + (z[1] - a[1]) * i / 40] for i in range(41)]
        def cod(l):  # polyline6
            r = ""; u = [0, 0]
            for x, y in l:
                for k, v in ((1, round(y * 1e6)), (0, round(x * 1e6))):
                    d = v - u[k]; u[k] = v; d = ~(d << 1) if d < 0 else d << 1
                    while d >= 32: r += chr((32 | (d & 31)) + 63); d >>= 5
                    r += chr(d + 63)
            return r
        def valhalla(r):
            est["n"] += 1; est["urls"].append(r.request.post_data)
            if est["caido"]: return r.abort()
            if est["mal"]: est["mal"] -= 1; return r.fulfill(status=400, headers=H, content_type="application/json", body='{"error":"No path could be found for input"}')
            l = [(x["lon"], x["lat"]) for x in json.loads(r.request.post_data)["locations"]]; r.fulfill(headers=H, content_type="application/json", body=json.dumps({"trip": {"legs": [{"shape": cod(linea(a, z)), "elevation": [700, 400, 700], "elevation_interval": 400} for a, z in zip(l, l[1:])]}}))
        def brouter(r):
            est["reserva"] += 1; a, z = [[float(x) for x in y.split(",")] for y in urllib.parse.parse_qs(urllib.parse.urlparse(r.request.url).query)["lonlats"][0].split("|")]
            r.fulfill(headers=H, content_type="application/json", body=json.dumps({"features": [{"geometry": {"type": "LineString", "coordinates": [[x, y, 500 + i] for i, (x, y) in enumerate(linea(a, z))]}}]}))
        p.route(re.compile("valhalla1"), valhalla); p.route(re.compile("brouter.de"), brouter); p.route(re.compile("nominatim"), lambda r: r.fulfill(headers=H, content_type="application/json", body=json.dumps([{"place_id": 1, "name": "Penàguila", "display_name": "Penàguila, L'Alcoià, Alicante, España", "lat": "38.6794", "lon": "-0.359"}] if "Pen" in r.request.url else [])))
        p.goto(U + "nuevo"); p.get_by_role("button", name="Dibujarlo en el mapa").click(); d = p.get_by_role("dialog"); expect(d.locator("canvas")).to_be_visible(); alto = d.locator(".tz-mapa").bounding_box()["height"]; expect(d.locator(".tz-guia")).to_contain_text("en el mapa donde empieza"); usar = d.get_by_role("button", name="Usar este recorrido"); expect(usar).to_be_disabled()
        d.get_by_role("searchbox").fill("zzz"); d.get_by_role("button", name="Buscar").click(); expect(d.get_by_role("alert")).to_contain_text("No se ha encontrado"); d.get_by_role("searchbox").fill("Penaguila"); d.get_by_role("button", name="Buscar").click(); d.get_by_role("button", name="Penàguila").click(); expect(d.locator(".hito")).to_have_count(1); p.wait_for_timeout(2500); expect(d.locator(".tz-guia")).to_contain_text("siguiente sitio"); c = d.bounding_box(); assert c["x"] == 0 and c["width"] == w, c; p.screenshot(path=str(CAP / f"{n}-guia.png"))
        q = d.locator(".tz-mapa").bounding_box(); toca = lambda x, y: p.mouse.click(q["x"] + q["width"] * x, q["y"] + q["height"] * y)
        toca(.2, .3); expect(usar).to_be_enabled(); expect(d.locator(".tz-dato")).to_contain_text("km"); expect(d.locator(".tz-dato")).to_contain_text("m +"); km1 = d.locator(".tz-dato b").first.inner_text()
        q = d.locator(".tz-mapa").bounding_box(); toca(.75, .25); expect(d.locator(".hito")).to_have_count(3); expect(d.locator(".tz-dato b").first).not_to_have_text(km1); assert not p.evaluate("document.documentElement.scrollWidth > innerWidth"); assert q["height"] >= h * .33, q; assert abs(q["height"] - alto) < 2, (q, alto); p.wait_for_timeout(1500); p.screenshot(path=str(CAP / f"{n}-trazar.png"))
        antes = est["n"]; d.get_by_role("button", name="Volver a la salida").click(); expect(d.locator(".hito")).to_have_count(4); expect(usar).to_be_enabled(); assert est["n"] == antes + 1; expect(d.get_by_role("button", name="Volver a la salida")).to_be_disabled()
        d.get_by_role("button", name="Deshacer").click(); expect(d.locator(".hito")).to_have_count(3); d.locator(".hito").nth(1).click(); expect(d.locator(".hito")).to_have_count(2)
        est["mal"] = 1; d.get_by_text("Gravel").click(); expect(d.get_by_role("alert")).to_contain_text("No sale un camino entre el punto 1 y el 2"); expect(usar).to_be_disabled(); d.get_by_text("Carretera", exact=True).click(); expect(usar).to_be_enabled(); est["caido"] = True; toca(.15, .6); expect(d.locator(".hito")).to_have_count(3); expect(usar).to_be_enabled(); assert est["reserva"] == 1, est; est["caido"] = False; d.get_by_role("button", name="Ida y vuelta").click(); expect(d.locator(".hito")).to_have_count(5); expect(usar).to_be_enabled()
        usar.click(); expect(d).to_have_count(0); expect(p.locator(".subir")).to_contain_text("Dibujado por ti"); p.get_by_role("button", name="Cambiar el dibujo").click(); expect(p.locator(".hito")).to_have_count(5); p.get_by_role("button", name="Cerrar").click()
        p.screenshot(path=str(CAP / f"{n}-trazado-form.png")); p.locator("#f-nombre").fill("Vuelta mía"); p.get_by_label("Fecha").fill("2027-05-02"); p.get_by_label("Hora de salida").fill("08:00"); p.get_by_role("button", name="Crear evento").click(); expect(p.locator("h1")).to_have_text("Vuelta mía"); expect(p.locator(".cab .datos")).to_contain_text("km")
        with p.expect_download() as x: p.get_by_role("button", name="Descargar GPX para el Garmin").click()
        assert "<trkpt" in pathlib.Path(x.value.path()).read_text(); assert len(est["urls"]) - len(set(est["urls"])) <= 1, est["urls"]; print(n, "bien")
    assert not fallos, fallos
