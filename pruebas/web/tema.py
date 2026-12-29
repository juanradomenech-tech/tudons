"""Día, noche y automático. Necesita `vite preview --port 4173`."""
from playwright.sync_api import sync_playwright, expect
U = "http://localhost:4173/#/"; FONDO = "getComputedStyle(document.body).backgroundColor"; NEGRO, BLANCO = "rgb(0, 0, 0)", "rgb(255, 255, 255)"
with sync_playwright() as pw:
    b = pw.chromium.launch(); fallos = []
    for claro in (False, True):
        c = b.new_context(locale="es-ES", color_scheme="light" if claro else "dark", viewport={"width": 360, "height": 740}); p = c.new_page(); p.on("pageerror", lambda e: fallos.append(str(e))); color = lambda: p.evaluate(FONDO)
        p.goto(U + "perfil"); expect(p.get_by_role("button", name="Noche")).to_have_attribute("aria-pressed", "true"); assert color() == NEGRO  # el de siempre, diga lo que diga el aparato
        p.get_by_role("button", name="Día", exact=True).click(); assert color() == BLANCO and p.evaluate("document.querySelector('meta[name=theme-color]').content") == "#ffffff" and p.evaluate("document.querySelector('meta[name=color-scheme]').content") == "light only"
        p.reload(wait_until="commit"); p.wait_for_selector("body"); assert p.evaluate("getComputedStyle(document.documentElement).backgroundColor") == BLANCO, "destello negro al abrir"; assert "only" in p.evaluate("getComputedStyle(document.documentElement).colorScheme")
        p.get_by_role("button", name="Automático").click(); assert color() == (BLANCO if claro else NEGRO); p.emulate_media(color_scheme="dark" if claro else "light"); p.wait_for_timeout(100); assert color() == (NEGRO if claro else BLANCO); assert not p.evaluate("document.documentElement.scrollWidth > innerWidth")
        p.get_by_role("button", name="Noche").click(); assert color() == NEGRO; c.close()
    assert not fallos, fallos; print("tema bien")
