"""Gráfico de la noche con Apple Salud simulado (VITE_NUBE=local). Noche inventada."""
import json, sys, pathlib, time
from playwright.sync_api import sync_playwright, expect
CAP = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/cap"); URL = "http://localhost:4173/"; expect.set_options(timeout=10000)
F = [("lig",18),("prof",26),("lig",4),("des",3),("lig",45),("rem",16),("des",2),("lig",30),("prof",3),("lig",8),("rem",8),("des",4),("lig",68),("rem",20),("des",16),("lig",42),("rem",24),("des",4),("lig",40),("rem",18),("lig",9),("des",42),("lig",8)]
def noche(fin, l, f):
    t = fin - sum(m for _, m in l) * 60000; r = []
    for k, m in l: r.append({"ini": t, "fin": t + m * 60000, "fase": k, "fuente": f}); t += m * 60000
    return r
hoy = int(time.time() * 1000) // 86400000 * 86400000 + 6 * 3600000 + 1200000 - 86400000
D = noche(hoy, F, "Apple Watch de Ana") + noche(hoy - 86400000, F[::-1], "Apple Watch de Ana") + noche(hoy, [("lig", 300), ("prof", 80)], "WHOOP")
G = {k: [{"fuente": "WHOOP" if k == "o2" else "Apple Watch de Ana", "apple": k != "o2", "dias": [[hoy - i * 86400000 - 6 * 3600000 - 1200000 - 3600000, round(v + (i * 7 % 5 - 2) * d, 2)] for i in range(0, 200) if k != "vo2" or i % 6 == 0]}] for k, v, d in [("vo2", 44, .4), ("rep", 49, 1), ("vfc", 52, 4), ("resp", 14, .3), ("o2", 96, .5), ("temp", 34.8, .1), ("pas", 8000, 900), ("kcal", 620, 80)]}
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []
    for n, w, h in [("movil", 393, 852), ("pequeno", 320, 640), ("ordenador", 1280, 900)]:
        p = b.new_context(locale="es-ES", timezone_id="Europe/Madrid", viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=w < 700, has_touch=w < 700).new_page(); p.on("pageerror", lambda e: fallos.append(str(e)))
        p.goto(URL); p.evaluate("([n, d, g]) => { localStorage.setItem('tudons-nube', n); sessionStorage.setItem('tudons-sesion', 'u1'); localStorage.setItem('tudons-salud-prueba', d); localStorage.setItem('tudons-reloj-prueba', g); }", [json.dumps({"usuarios": {"u1": {"nombre": "Ana", "condiciones": 1}}}), json.dumps(D), json.dumps(G)])
        p.goto(URL + "?x#/conectores"); p.get_by_role("button", name="Conectar Apple Salud").click(); p.get_by_role("link", name="Ver mis datos").click(); s = p.locator(".sueno-b"); expect(s).to_contain_text("Apple Watch de Ana"); expect(s.locator(".fases li").first).to_contain_text("1 h 11 min"); expect(s.locator(".fases li")).to_have_count(4)
        assert s.locator(".hip-caja i").count() == len(F); c = s.locator(".hip-caja"); q = c.bounding_box(); fuera = p.evaluate("() => { const c = document.querySelector('.hip-caja').getBoundingClientRect(); return [...document.querySelectorAll('.hip-caja *')].some((e) => { const r = e.getBoundingClientRect(); return r.right > c.right + 1 || r.left < c.left - 1 || r.bottom > c.bottom + 1; }); }"); assert not fuera
        c.focus(); p.keyboard.press("ArrowRight"); p.keyboard.press("ArrowRight"); expect(s.locator("figcaption")).to_contain_text("Profundo, de"); expect(s.locator("figcaption")).to_contain_text("26 min"); assert not p.evaluate("document.documentElement.scrollWidth > innerWidth"); s.screenshot(path=str(CAP / f"{n}-noche.png"))
        r = p.locator(".reloj"); expect(r).to_contain_text("VO₂ máx"); expect(r).to_contain_text("De WHOOP: oxígeno en sangre."); expect(r.locator(".datos > div")).to_have_count(8); expect(r.locator(".tendencias section")).to_have_count(8); assert "NaN" not in r.inner_text()
        for x in ["30 días", "1 año", "3 meses"]: r.get_by_role("button", name=x).click(); assert not p.evaluate("document.documentElement.scrollWidth > innerWidth")
        r.screenshot(path=str(CAP / f"{n}-reloj.png"))
        s.locator(".noche-cab").first.get_by_role("button", name="Anterior").click(); expect(s.locator("h2")).to_contain_text("Noche del"); expect(s.locator(".mes-s").first).to_contain_text("Media de"); expect(s.locator(".rosco")).to_be_visible(); expect(s.locator(".noche-cab").first.get_by_role("button", name="Anterior")).to_be_disabled(); p.goto(URL + "?x#/conectores"); p.get_by_role("button", name="Desconectar").click(); expect(p.get_by_role("button", name="Conectar Apple Salud")).to_be_visible(); expect(r).to_have_count(0)
        print(n, "bien")
    assert not fallos, fallos
