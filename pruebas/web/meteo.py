"""El tiempo en la pantalla del evento, con una previsión inventada. `npm run build` y `npx vite preview --port 4173`."""
import datetime as D, json, math, pathlib, re, sys
from playwright.sync_api import sync_playwright, expect
U = "http://localhost:4173/"; CAP = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; GPX = next((pathlib.Path(__file__).parent.parent / "gpx").glob("*.gpx")); expect.set_options(timeout=15000); modo = {"x": "ok"}; pide = []
def previ(r):
    pide.append(r.request.url)
    if modo["x"] == "mal": return r.abort()
    h0 = D.datetime.now(D.timezone.utc).replace(minute=0, second=0, microsecond=0); alto = "altitude" in r.request.url
    s = [{"time": (h0 + D.timedelta(hours=i)).strftime("%Y-%m-%dT%H:%M:%SZ"), "data": {"instant": {"details": {"air_temperature": 7.6 + 3 * math.sin(i / 3), "wind_speed": 6.0, "wind_from_direction": 315}}, "next_1_hours": {"summary": {"symbol_code": "lightrain"}, "details": {"precipitation_amount": 0.4}}}} for i in range(80)]
    r.fulfill(status=200, headers={"access-control-allow-origin": "*", "content-type": "application/json"}, body=json.dumps({"properties": {"timeseries": s}}))
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []
    for w in (360, 1280):
        p = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": w, "height": 800}).new_page(); p.on("pageerror", lambda e: fallos.append(str(e))); p.route(re.compile("openfreemap"), lambda r: r.abort()); p.route(re.compile("api.met.no"), previ); modo["x"] = "ok"
        def crea(dias):
            p.goto(U + "#/nuevo"); p.locator("input[type=file]").first.set_input_files(GPX); p.get_by_label("Nombre").fill("Prueba"); p.get_by_label("Fecha").fill((D.date.today() + D.timedelta(days=dias)).isoformat()); p.get_by_label("Hora de salida").fill("12:45"); p.get_by_role("button", name=re.compile("^(Guardar|Crear)")).last.click(); p.wait_for_url(re.compile("evento/"))
        crea(1); m = p.locator(".meteo"); expect(m).to_contain_text("Salida"); expect(m).to_contain_text("°"); expect(m).to_contain_text("Viento de 22 km/h del noroeste"); expect(m).to_contain_text("lleva chubasquero"); expect(m.get_by_role("link", name="MET Norway")).to_be_visible(); assert not p.evaluate("document.documentElement.scrollWidth>innerWidth"); assert "NaN" not in m.inner_text(); expect(m).to_contain_text("Cada media hora"); n = len(pide); p.reload(); expect(m).to_contain_text("Cada media hora"); expect(m.locator("tbody tr").first).to_contain_text("11:30"); assert m.locator("tbody tr").count() >= 9; m.screenshot(path=f"{CAP}/meteo-{w}.png"); fr = p.locator(".franja svg").first; expect(fr).to_be_visible(); caja, per = fr.bounding_box(), p.locator(".perfil [role=slider]").bounding_box(); assert abs(caja["x"] - per["x"]) < 1 and abs(caja["width"] - per["width"]) < 1 and abs(per["y"] + per["height"] - caja["y"]) < 3, ("la franja no va pegada al perfil", caja, per); tx = fr.evaluate("e => e.outerHTML"); assert "12:45" in tx and "NaN" not in tx; hs = fr.locator(".me-ho"); cx = sorted((hs.nth(i).bounding_box() for i in range(hs.count())), key=lambda b: b["x"]); assert all(a["x"] + a["width"] <= b["x"] for a, b in zip(cx, cx[1:])), "horas pisadas"; p.locator(".perfil [role=slider]").focus(); p.keyboard.press("End"); expect(p.locator(".perfil .lectura")).to_contain_text("viento de 22 km/h"); p.locator(".perfil").screenshot(path=f"{CAP}/franja-{w}.png"); assert not p.evaluate("document.documentElement.scrollWidth>innerWidth"); assert "NaN" not in m.inner_html(); assert len(pide) == n, "repite la consulta antes de tiempo"
        assert all(len(x.split(".")[1]) <= 4 for u in pide for x in re.findall(r"(?:lat|lon)=(-?\d+\.\d+)", u))
        crea(30); expect(m).to_contain_text("cuando falten unos 9 días"); p.evaluate("localStorage.clear()"); modo["x"] = "mal"; p.reload(); crea(2); expect(m).to_contain_text("No se ha podido consultar")
    assert not fallos, fallos; print("meteo bien")
