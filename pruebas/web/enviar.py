"""«Enviar a Garmin»: menú de compartir en el móvil, descarga si falla."""
from playwright.sync_api import sync_playwright
import sys
JS = """window.__c = []; navigator.canShare = () => true; navigator.share = (d) => { if (window.__falla) return Promise.reject(new DOMException('x', window.__falla)); const f = d.files[0]; return f.text().then((x) => window.__c.push([f.name, f.type, x.includes('<trkpt') || x.includes('<rtept')])); };"""
with sync_playwright() as pw:
    b = pw.chromium.launch(); c = b.new_context(**{"viewport": {"width": 390, "height": 760}, "is_mobile": True, "has_touch": True, "device_scale_factor": 2, "locale": "es-ES"}); p = c.new_page(); p.add_init_script(JS)
    p.goto("http://localhost:4173/#/eventos"); p.get_by_role("button", name="Ver con recorridos de ejemplo").click(); p.wait_for_timeout(800); p.locator("main a[href*='evento']").first.click()
    k = p.get_by_role("button", name="Enviar a Garmin"); k.scroll_into_view_if_needed(); p.wait_for_timeout(500); p.screenshot(path=(sys.argv[1] if len(sys.argv) > 1 else "/tmp") + "/enviar.png")
    k.click(); p.wait_for_function("window.__c.length === 1"); r = p.evaluate("window.__c[0]"); assert r[0].endswith(".gpx") and r[2], r
    p.evaluate("window.__falla = 'NotAllowedError'")
    with p.expect_download(): k.click()
    print("enviar bien", r)
