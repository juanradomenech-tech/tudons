"""«Tu día», vatios por latido y los anillos de Apple (datos inventados, VITE_NUBE=local). Necesita `vite preview --port 4173`."""
import datetime as D, json, pathlib, sys, time
from playwright.sync_api import sync_playwright, expect
R = pathlib.Path(__file__).parent.parent / "fit-web"; U = "http://localhost:4173/#/"; CAP = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; expect.set_options(timeout=20000)
hoy = D.datetime.now().replace(hour=7, minute=0, second=0, microsecond=0); ms = lambda d: int(d.timestamp() * 1000)
if D.datetime.now() < hoy: hoy = D.datetime.now() - D.timedelta(minutes=20)
DIAS = {f"d{i}": {"c": {"ini": ms(hoy - D.timedelta(days=i, hours=8)), "esf": 14, **({"fin": ms(hoy - D.timedelta(days=i - 1, hours=8))} if i else {})}, "r": {"p": 60 + i % 9 if i else 74, "vfc": 40 + i % 5, "rep": 52 + i % 3}, "s": {"ini": ms(hoy - D.timedelta(days=i, hours=7)), "fin": ms(hoy - D.timedelta(days=i)), "dur": 390, "nec": 560}} for i in range(40)}
ENT = {f"e{m}": {"ini": int((time.time() - m * 86400) * 1000), "fin": int((time.time() - m * 86400 + 4000) * 1000), "dep": "cycling", "med": 136 - (m % 4) + (m > 8) * 4, "esf": 13} for m in range(1, 30)}
ANI = {"hoy": {"mov": 640, "movMeta": 800, "eje": 48, "ejeMeta": 60, "pie": 7, "pieMeta": 12}}
METE = """async () => { const d = await new Promise((r) => { const q = indexedDB.open('tudons-salidas'); q.onsuccess = () => r(q.result); }), o = d.transaction('salidas', 'readwrite').objectStore('salidas'), l = await new Promise((r) => { const q = o.getAll(); q.onsuccess = () => r(q.result); }), x = l.find((y) => y?.resumen); for (let m = 1; m < 120; m++) { if (m > 7 && m % 7 === 3) continue; const z = structuredClone(x); z.id = 'u' + m; z.inicio = Date.now() / 1000 - m * 86400; z.resumen.fcMedia = NaN; z.resumen.wNorm = 160 + (m % 5) * 3; z.resumen.wMedia = 150; z.resumen.marcha = 3600; z.resumen.total = 3700; o.put(z, z.id); } await new Promise((r) => (o.transaction.oncomplete = r)); }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []
    for w in (320, 390, 1280):
        p = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": w, "height": 900}).new_page(); p.on("pageerror", lambda e: fallos.append(str(e)))
        p.goto(U); p.evaluate("([n, a]) => { localStorage.setItem('tudons-nube', n); sessionStorage.setItem('tudons-sesion', 'u1'); localStorage.setItem('tudons-salud-prueba', '[]'); localStorage.setItem('tudons-anillos-prueba', a); localStorage.setItem('tudons-salud', '1'); }", [json.dumps({"usuarios": {"u1": {"nombre": "Ana", "condiciones": 1}}, "whoop": {"u1": {"estado": {"ultima": ms(D.datetime.now())}, "dias": DIAS, "entrenos": ENT}}}), json.dumps(ANI)])
        p.goto(U + "salidas"); p.reload(); p.locator("input[type=file]").first.set_input_files(R / "garmin.zip"); expect(p.locator(".tarjeta")).to_have_count(1); p.evaluate(METE); p.goto(U); p.reload()
        d = p.locator(".tu-dia"); expect(d.locator("li")).to_have_count(3); expect(d).to_contain_text("de 9:20 que necesitas"); expect(d).to_contain_text("tu salida media"); expect(d).to_contain_text("74%")
        cajas = [x.bounding_box() for x in d.locator("li > *").all()]; assert all(x["x"] >= 0 and x["x"] + x["width"] <= w for x in cajas), cajas; assert d.evaluate("e => [...e.querySelectorAll('li')].every(l => l.scrollWidth <= l.clientWidth + 1)")
        c = p.locator(".consejo"); expect(c.get_by_text("Lo tuyo son 6:30")).to_have_count(0); expect(c).to_contain_text("9 días seguidos en bici"); expect(c).to_contain_text("Según WHOOP, necesitas 9:20 h")
        a = p.locator(".anillos"); expect(a).to_contain_text("Movimiento, de 800"); la = p.locator(".latido"); expect(la).to_contain_text("vatios por latido"); assert "NaN" not in p.locator("main").inner_text() and not p.evaluate("document.documentElement.scrollWidth > innerWidth")
        for n, e in (("dia", d), ("anillos", a), ("latido", la), ("consejo", c)): e.screenshot(path=f"{CAP}/{n}-{w}.png")
        q = p.locator(".pico"); q.locator("input[type=date]").fill((D.date.today() + D.timedelta(days=60)).isoformat()); q.get_by_role("button", name="Calcular mi plan").click(); expect(q.locator(".pi-hoy")).to_contain_text("Descansa: llevarás 9 días seguidos"); expect(d).to_contain_text("hoy toca descansar")
    assert not fallos, fallos; print("dia bien")
