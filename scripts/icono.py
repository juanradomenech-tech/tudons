"""Icono de Tudons: la bola 8 con los tres colores del índice. Necesita fonttools, brotli, pillow y playwright. Uso: python3 scripts/icono.py"""
import io, json, pathlib
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from PIL import Image
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).parent.parent
GRIS = "#494748"
f = TTFont(R / "node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2"); gs = f.getGlyphSet(); g = gs[f.getBestCmap()[ord("8")]]
p = SVGPathPen(gs, ntos=lambda x: f"{x:.0f}"); g.draw(p); b = BoundsPen(gs); g.draw(b); x0, y0, x1, y1 = b.bounds
C, S, ALTO = 256, 226, 156  # centro, radio de la bola y altura del 8
k = ALTO / (y1 - y0); ocho = f'<path transform="translate({C - (x0 + x1) / 2 * k:.2f} {C + (y0 + y1) / 2 * k:.2f}) scale({k:.4f} {-k:.4f})" d="{p.getCommands()}" fill="#000"/>'
# Girada un 10 % a la izquierda y otro 10 % hacia arriba, como en `IndiceTudons.tsx`.
giro = f"translate({C - .2 * S:.1f} {C - .2 * S:.1f}) rotate(-135) scale(.9592 1) rotate(135) translate({-C} {-C})"
gira8 = f"translate({C - .2 * S:.1f} {C - .2 * S:.1f}) rotate(5) scale(.96) translate({-C} {-C})"
def ola(y): return f"M0 {y}C90 {y - 26} 170 {y - 26} {C} {y}S422 {y + 26} 512 {y}V512H0Z"
svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><radialGradient id="n" cx=".34" cy=".24" r=".85"><stop offset="0" stop-color="#7d7d7d"/><stop offset=".32" stop-color="#333"/><stop offset="1" stop-color="#121212"/></radialGradient><radialGradient id="s" cx=".34" cy=".22" r=".95"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient><radialGradient id="d" cx=".3" cy=".25" r=".95"><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#cfcfcf"/></radialGradient><clipPath id="c"><circle cx="{C}" cy="{C}" r="{S}"/></clipPath></defs><circle cx="{C}" cy="{C}" r="{S}" fill="url(#n)"/><g clip-path="url(#c)" stroke="#0b0b0b" stroke-width="8"><path d="{ola(178)}" fill="#f4f4f4"/><path d="{ola(272)}" fill="#6cc5ff"/><path d="{ola(366)}" fill="#ff671f"/></g><circle cx="{C}" cy="{C}" r="{S}" fill="url(#s)"/><g transform="{giro}"><circle cx="{C}" cy="{C}" r="125" fill="url(#d)" stroke="#0b0b0b" stroke-width="16"/></g><g transform="{gira8}">{ocho}</g><ellipse cx="143" cy="89" rx="37" ry="15" fill="#fff" opacity=".5" transform="rotate(-42 143 89)"/></svg>'''
# En la web, la bola sola: sin borde ni fondo y hasta el filo. Apple no admite iconos transparentes, así que en el iPhone va sobre gris, para que la bola contraste (Juanra, 1-1-2027).
suelta = svg.replace('viewBox="0 0 512 512"', f'viewBox="{C - S} {C - S} {2 * S} {2 * S}"'); (R / "public/icono.svg").write_text(suelta)
# Sobre el gris, el brillo del negro se confundía con el fondo: aquí el negro es más negro.
oscura = svg.replace('#7d7d7d', '#3d3d3d').replace('"#333"', '"#141414"').replace('"#121212"', '"#050505"').replace('stop-opacity=".3"', 'stop-opacity=".1"')
with sync_playwright() as pw:
    n = pw.chromium.launch(); q = n.new_page(viewport={"width": 1024, "height": 1024})
    def foto(x, fondo): q.set_content(f"<style>*{{margin:0}}body{{background:{fondo}}}svg{{display:block;width:1024px}}</style>{x}"); return Image.open(io.BytesIO(q.screenshot(omit_background=True)))
    im, sola = foto(oscura, GRIS).convert("RGB"), foto(suelta, "transparent").convert("RGBA")
for s in (192, 512): sola.resize((s, s), Image.LANCZOS).save(R / f"public/icono-{s}.png", optimize=True)
im.resize((180, 180), Image.LANCZOS).save(R / "public/icono-180.png", optimize=True)
im.save(R / "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png", optimize=True)
