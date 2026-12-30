"""El tono de la cabecera es el mismo en toda su altura, también donde se cruza con el velo de la hora."""
from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for tema in ("dia", "noche"):
        c = b.new_context(viewport={"width": 393, "height": 740}, is_mobile=True, has_touch=True); p = c.new_page()
        p.add_init_script("const s=CSS.supports.bind(CSS); CSS.supports=(a,b)=>a==='-webkit-touch-callout'||s(a,b); localStorage.setItem('tudons-tema','%s')" % tema)
        p.goto("http://localhost:4173/#/legal"); p.wait_for_timeout(1000)
        p.evaluate("const e=document.createElement('div'); e.style.cssText='position:absolute;left:0;top:0;width:100%;height:2500px;background:#808080;z-index:5'; document.body.append(e); scrollTo(0,900)"); p.wait_for_timeout(500)
        p.screenshot(path="/tmp/velo.png"); im = Image.open("/tmp/velo.png").convert("RGB"); v = [im.getpixel((300, y))[0] for y in range(0, 46)]
        print(tema, v[::3]); assert max(v) - min(v) <= 6, v
print("velo bien")
