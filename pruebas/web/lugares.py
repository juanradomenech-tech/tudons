"""Buscar pueblos y puertos con un mapa de mentira (npm run build)."""
import json, pathlib, re, sys, urllib.parse
from playwright.sync_api import sync_playwright, expect
CAP = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/cap"); expect.set_options(timeout=10000)
def mapa(ruta):
    q = urllib.parse.parse_qs(ruta.request.post_data)["data"][0]; c = [float(x) for x in re.search(r"around:1600,([^)]*)", q)[1].split(",")]; p = lambda f: (lambda i: {"lat": c[i * 2], "lon": c[i * 2 + 1]})(int(f * (len(c) // 2 - 1)))
    ruta.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin": "*"}, body=json.dumps({"elements": [{"id": 1, **p(.2), "tags": {"place": "village", "name": "Benimar de la Serra"}}, {"id": 2, **p(.45), "tags": {"mountain_pass": "yes", "name": "Port de l'Alt", "ele": "1015"}}, {"id": 3, **p(.7), "tags": {"amenity": "drinking_water"}}, {"id": 4, "type": "way", "center": p(.8), "tags": {"amenity": "fuel", "brand": "Repsol"}}, {"id": 5, **p(.6), "tags": {"amenity": "bar", "name": "Bar Pascual"}}]}))
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []
    for n, w in [("movil", 393), ("pequeno", 320), ("ordenador", 1280)]:
        p = b.new_context(locale="es-ES", viewport={"width": w, "height": 852}, device_scale_factor=2, is_mobile=w < 700, has_touch=w < 700).new_page(); p.on("pageerror", lambda e: fallos.append(str(e))); p.route(re.compile("openfreemap"), lambda r: r.abort()); p.route(re.compile("overpass"), lambda r: r.fulfill(status=504, body=""))
        p.goto("http://localhost:4173/#/"); p.get_by_role("button", name="Ver con recorridos de ejemplo").click(); p.locator(".tarjeta a").first.click(); expect(p.locator(".col-listas .ruta li").nth(2)).to_be_visible(); antes = p.locator(".col-listas .ruta li").count()
        p.get_by_role("button", name="Buscar sitios").click(); d = p.get_by_role("dialog"); expect(d.get_by_role("alert")).to_contain_text("no responde"); p.unroute(re.compile("overpass")); p.route(re.compile("overpass"), mapa); d.get_by_role("button", name="Volver a intentarlo").click()
        expect(d.locator(".lugares li")).to_have_count(5); d.get_by_role("button", name="Bares").click(); expect(d.locator(".lugares li")).to_have_count(1); expect(d).to_contain_text("Bar Pascual"); d.get_by_role("button", name="Todo").click(); expect(d).to_contain_text("1.015 m"); expect(d.get_by_role("checkbox").nth(2)).not_to_be_checked(); p.wait_for_timeout(300); p.screenshot(path=str(CAP / f"{n}-lugares.png")); assert not p.evaluate("document.documentElement.scrollWidth > innerWidth")
        d.locator(".lugares li", has_text="Bar Pascual").get_by_role("checkbox").check(); d.get_by_role("button", name="Añadir 3 puntos").click(); expect(p.locator(".col-listas .ruta li")).to_have_count(antes + 3); expect(p.locator(".col-listas .ruta li", has_text="Bar Pascual")).to_contain_text("Bar-Cafetería"); p.locator(".perfil").first.screenshot(path=str(CAP / f"{n}-bar.png")); expect(p.locator(".col-listas .ruta")).to_contain_text("Port de l'Alt"); p.reload(); expect(p.locator(".col-listas .ruta li")).to_have_count(antes + 3); print(n, "bien")
    assert not fallos, fallos
