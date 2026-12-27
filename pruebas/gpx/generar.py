"""Genera los GPX inventados de las pruebas: un bucle con marcas y una recta sin altitud."""
import math, pathlib
d = pathlib.Path(__file__).parent
cab = '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="pruebas" xmlns="http://www.topografix.com/GPX/1/1">\n'
def pt(x, y, z=None, tag="trkpt"):
    e = "" if z is None else f"<ele>{z:.1f}</ele>"
    return f'<{tag} lat="{41 + y / 111.195:.6f}" lon="{-2 + x / (111.195 * math.cos(math.radians(41))):.6f}">{e}'
b = []
for i in range(1501):
    a = i / 1500 * 2 * math.pi; r = 8 + math.sin(5 * a)
    b.append(pt(r * math.sin(a), r * math.cos(a), 400 + 350 * (1 - math.cos(a)) + 2 * math.sin(i)) + "</trkpt>")
r = 8 + math.sin(5 * math.pi / 2)
w = pt(r, 0, None, "wpt") + "<name>Fuente del Pino</name></wpt>"
(d / "bucle.gpx").write_text(cab + w + "<trk><name>Bucle de prueba</name><trkseg>" + "".join(b) + "</trkseg></trk></gpx>", encoding="utf-8")
(d / "sin-altitud.gpx").write_text(cab + "<trk><name>Recta sin altitud</name><trkseg>" + "".join(pt(i / 20, 0) + "</trkpt>" for i in range(601)) + "</trkseg></trk></gpx>", encoding="utf-8")
