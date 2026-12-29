"""A cuántos vatios ir en un evento. Necesita `vite preview --port 4173`."""
import datetime as D, pathlib, re, sys
from playwright.sync_api import sync_playwright, expect
U = "http://localhost:4173/"; CAP = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; GPX = next((pathlib.Path(__file__).parent.parent / "gpx").glob("*.gpx")); expect.set_options(timeout=15000)
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []
    for w in (320, 390, 1280):
        p = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": w, "height": 800}).new_page(); p.on("pageerror", lambda e: fallos.append(str(e))); p.route(re.compile("openfreemap|api.met.no"), lambda r: r.abort()); q = p.locator(".ritmo")
        p.goto(U + "#/nuevo"); p.locator("input[type=file]").first.set_input_files(GPX); p.get_by_label("Nombre").fill("Prueba"); p.get_by_label("Fecha").fill((D.date.today() + D.timedelta(days=5)).isoformat()); p.get_by_label("Hora de salida").fill("08:00"); p.locator("#f-objetivo").fill("1"); p.locator("label:has(#f-objetivo) + label input").fill("30"); p.get_by_role("button", name=re.compile("^(Guardar|Crear)")).last.click(); p.wait_for_url(re.compile("evento/")); ev = p.url
        expect(q).to_contain_text("Falta tu FTP y tu peso"); p.goto(U + "#/perfil"); p.get_by_label("Peso (kg)").fill("70"); p.get_by_label("FTP (vatios)").fill("220"); p.get_by_role("button", name="Guardar", exact=True).first.click(); expect(p.get_by_text("Guardado.")).to_be_visible(); p.goto(ev); p.reload()
        # Un objetivo imposible se dice, y se ofrece el que sí sale
        expect(q).to_contain_text(re.compile("es demasiado|no salen las cuentas")); expect(q).to_contain_text("Con ninguna salida larga"); expect(q.get_by_role("button", name="En grupo", exact=True)).to_have_attribute("aria-pressed", "true"); g = q.locator(".datos").inner_text(); q.get_by_role("button", name="Solo", exact=True).click(); expect(q.locator(".datos")).not_to_have_text(g); assert q.locator(".ri-p li").count() >= 1
        mira = lambda: (p.evaluate("document.documentElement.scrollWidth > innerWidth"), re.search("NaN|undefined|Infinity", q.inner_text())); assert mira() == (False, None); q.screenshot(path=f"{CAP}/ritmo-no-{w}.png")
        q.get_by_role("button", name=re.compile("como objetivo")).click(); expect(q).to_contain_text(re.compile("Es posible|Vas con margen|muy exigente")); expect(q.get_by_role("button", name=re.compile("como objetivo"))).to_have_count(0); expect(q).to_contain_text("Plan para hacer"); assert mira() == (False, None); q.screenshot(path=f"{CAP}/ritmo-{w}.png")
        t = []
        for n in ("Suave", "Medio", "Fuerte"): q.get_by_role("button", name=n, exact=True).click(); expect(q).to_contain_text(f"Plan {n.lower()}"); assert mira() == (False, None); t.append(q.locator(".datos").inner_text())
        assert len(set(t)) == 3; q.screenshot(path=f"{CAP}/ritmo-fuerte-{w}.png"); p.reload(); expect(q.get_by_role("button", name="Fuerte", exact=True)).to_have_attribute("aria-pressed", "true"); q.get_by_role("button", name=re.compile("Mi objetivo")).click(); expect(q).to_contain_text("Plan para hacer")
        o = q.get_by_label("Tiempo objetivo, horas y minutos"); v = o.input_value(); q.get_by_role("button", name="5 minutos más").click(); q.get_by_role("button", name="5 minutos más").click(); expect(o).not_to_have_value(v); o.fill("999"); o.press("Enter"); expect(o).not_to_have_value("999"); o.click(); o.fill("210"); o.press("Enter"); expect(q.get_by_role("button", name="Mi objetivo: 2:10 h")).to_be_visible(); expect(q).to_contain_text("Plan para hacer 2:10 h"); assert mira() == (False, None); q.screenshot(path=f"{CAP}/ritmo-obj-{w}.png")
        q.get_by_role("button", name="5 minutos menos").click(); p.goto(U + "#/salidas"); p.wait_for_timeout(300); p.goto(ev); expect(q.get_by_role("button", name="Mi objetivo: 2:05 h")).to_be_visible()
        p.reload(); expect(q.get_by_role("button", name="Solo", exact=True)).to_have_attribute("aria-pressed", "true"); q.locator(".ri-p button").first.click(); expect(p.locator(".perfil .lectura")).to_contain_text("km ")
    assert not fallos, fallos; print("ritmo bien")
