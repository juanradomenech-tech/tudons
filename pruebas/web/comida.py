"""Comer y beber en la pantalla del evento. Necesita `vite preview --port 4173`."""
import datetime as D, pathlib, re, sys
from playwright.sync_api import sync_playwright, expect
U = "http://localhost:4173/"; CAP = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; GPX = next((pathlib.Path(__file__).parent.parent / "gpx").glob("*.gpx")); expect.set_options(timeout=15000)
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []
    for w in (360, 1280):
        p = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": w, "height": 800}).new_page(); p.on("pageerror", lambda e: fallos.append(str(e))); p.route(re.compile("openfreemap|api.met.no"), lambda r: r.abort()); c = p.locator(".comida")
        def crea(h, m="0"):
            p.goto(U + "#/nuevo"); p.locator("input[type=file]").first.set_input_files(GPX); p.get_by_label("Nombre").fill("Prueba"); p.get_by_label("Fecha").fill((D.date.today() + D.timedelta(days=5)).isoformat()); p.get_by_label("Hora de salida").fill("08:00"); p.locator("#f-objetivo").fill(h); p.locator("label:has(#f-objetivo) + label input").fill(m); p.get_by_role("button", name=re.compile("^(Guardar|Crear)")).last.click(); p.wait_for_url(re.compile("evento/"))
        mira = lambda: (p.evaluate("document.documentElement.scrollWidth > innerWidth"), re.search("NaN|undefined|Infinity", c.inner_text()))
        crea("0", "55"); expect(c).to_contain_text("no hace falta cargar hidratos"); expect(c.locator(".ruta")).to_have_count(0); assert mira() == (False, None); c.screenshot(path=f"{CAP}/comida-corta-{w}.png"); expect(p.locator('.co .co-i')).to_have_count(3); expect(p.locator('.co')).to_contain_text('No hace falta comer'); p.locator('.perfil').screenshot(path=f'{CAP}/co-corta-{w}.png')
        crea("5"); expect(c).to_contain_text("Falta tu peso"); expect(c.locator(".datos dd").first).to_have_text("60g"); expect(c).to_contain_text("te vendrían mejor 90 g"); expect(c).to_contain_text("no tienes ningún avituallamiento")
        z = p.locator('.co'); n_ = z.locator('.co-i').count(); assert n_ >= 6, n_; cj = [x.bounding_box() for x in z.locator('.co-r').first.locator('.co-i').all()]; assert all(a['x'] + a['width'] <= b['x'] + 1 for a, b in zip(cj, cj[1:])) and cj[0]['x'] >= 0 and cj[-1]['x'] + cj[-1]['width'] <= w, cj; z.locator('.co-r').last.locator('.co-i').first.click(); expect(p.locator('.co-sel')).to_contain_text('g de hidratos'); p.locator('.perfil').screenshot(path=f'{CAP}/co-larga-{w}.png')
        ev = p.url; p.goto(U + "#/perfil"); p.get_by_label("Peso (kg)").fill("70"); p.get_by_role("button", name="Guardar", exact=True).first.click(); expect(p.get_by_text("Guardado.")).to_be_visible(); p.goto(ev); p.reload(); expect(c).to_contain_text("Entre 560 y 700 g de hidratos"); expect(c).to_contain_text("a las 6:00")
        # Los ajustes se guardan y guardar el perfil no los borra
        c.get_by_text("Ajustar a mí").click(); c.get_by_label("Hidratos por hora que ya tomas").select_option("90"); expect(c.locator(".datos dd").first).to_have_text("90g"); expect(c.get_by_text("te vendrían mejor")).to_have_count(0); c.get_by_label("Qué llevas en el bidón").select_option("false"); c.get_by_text("Toma a toma").click(); expect(c.locator(".com-t")).to_have_count(18)
        p.goto(U + "#/perfil"); p.get_by_label("Peso (kg)").fill("71"); p.get_by_role("button", name="Guardar", exact=True).first.click(); expect(p.get_by_text("Guardado.")).to_be_visible(); p.goto(ev); p.reload(); expect(c.locator(".datos dd").first).to_have_text("90g"); c.get_by_text("Toma a toma").click(); assert mira() == (False, None); c.screenshot(path=f"{CAP}/comida-larga-{w}.png")
        c.locator(".ruta button").nth(2).click(); expect(p.locator(".perfil .lectura")).to_contain_text("km "); c.get_by_role("button", name="Buscar dónde parar en el recorrido").click(); expect(p.get_by_role("dialog")).to_be_visible()
    assert not fallos, fallos; print("comida bien")
