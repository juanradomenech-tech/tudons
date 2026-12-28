"""Historial de Strava con su archivo (servidor de mentira, VITE_NUBE=local). Necesita `vite preview --port 4173`."""
import gzip, io, json, pathlib, re, sys, zipfile
from playwright.sync_api import sync_playwright, expect
R = pathlib.Path(__file__).parent.parent / "fit-web"; U = "http://localhost:4173/#/"; CAP = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; expect.set_options(timeout=20000)
b = io.BytesIO(); z = zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED); z.writestr("activities.csv", 'ID,Fecha,Nombre,Tipo de actividad,Descripción,Nombre de archivo\n1,x,"A, b",Bicicleta,,activities/1.fit.gz\n2,x,B,Bicicleta,,activities/2.fit\n3,x,C,Carrera,,activities/3.fit.gz\n4,x,D,Bicicleta,,activities/4.fit.gz\n')
z.writestr("activities/1.fit.gz", gzip.compress((R / "anterior.fit").read_bytes())); z.writestr("activities/2.fit", (R / "rodillo.fit").read_bytes()); z.writestr("activities/3.fit.gz", b"x"); z.writestr("activities/4.fit.gz", gzip.compress((R / "roto.fit").read_bytes()[:40])); z.writestr("media/foto.jpg", b"0" * 3000000); z.close()
with sync_playwright() as pw:
    n = pw.chromium.launch(); fallos = []; p = n.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": 360, "height": 740}).new_page(); p.on("pageerror", lambda e: fallos.append(str(e)))
    p.goto(U); p.evaluate("([n]) => { localStorage.setItem('tudons-nube', n); sessionStorage.setItem('tudons-sesion', 'u1'); }", [json.dumps({"usuarios": {"u1": {"nombre": "Ana", "condiciones": 1}}})]); p.goto(U + "conectores"); p.reload()
    c = p.locator(".conector", has=p.get_by_role("heading", name="Strava")); expect(c.get_by_role("link", name="Pide tu archivo en Strava")).to_have_attribute("href", re.compile("download_my_account")); sube = lambda b, nombre="export.zip": c.locator("input[type=file]").set_input_files({"name": nombre, "mimeType": "application/zip", "buffer": b})
    sube(b"no soy un zip"); expect(c.get_by_role("alert")).to_contain_text("Ese no es el archivo de Strava")
    sube(b.getvalue()); expect(c).to_contain_text("Historial de Strava cargado."); expect(c).to_contain_text("Nuevas: 2; ya las tenías: 0; de otros deportes: 1; no se han podido leer: 1."); assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"); c.screenshot(path=f"{CAP}/strava.png")
    sube(b.getvalue()); expect(c).to_contain_text("Nuevas: 0; ya las tenías: 2"); c.get_by_role("link", name="Ver mis salidas").click(); p.evaluate("localStorage.setItem('tudons-periodo', '{\"tipo\":\"todo\"}')"); p.reload(); expect(p.locator(".tarjeta")).to_have_count(2)
    assert not fallos, fallos; print("strava bien")
