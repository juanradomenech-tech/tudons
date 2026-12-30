import re,pathlib
d=pathlib.Path('dist'); h=(d/'index.html').read_text()
F='<script>localStorage.setItem("tudons-tema","dia")</script>'
f=lambda s:s.replace('<head>','<head>'+F,1)
def quita(s): return re.sub(r'<div id="techo"[^>]*></div>','',s)
(d/'a.html').write_text(f(quita(h)))
(d/'b.html').write_text(f(h))
(d/'c.html').write_text(f(h.replace(', viewport-fit=cover','')))
(d/'d.html').write_text(f(h).replace('</head>','<style>html,#root{overflow-x:visible!important;overscroll-behavior:auto!important}</style></head>'))
(d/'e.html').write_text(re.sub(r'color-scheme:light only|light only','light dark',f(h)).replace('</head>','<style>:root[data-tema=dia]{color-scheme:light dark!important}</style></head>'))
P='<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1%s"><style>html,body{background:#fff;margin:0;font:18px sans-serif}nav{%s;top:0;left:0;right:0;height:60px;background-color:#fff;z-index:9}</style></head><body><nav>BARRA</nav>'+'<p>Texto de prueba que pasa por detras de la hora</p>'*200
(d/'f.html').write_text(P%('','position:fixed')); (d/'g.html').write_text(P%(', viewport-fit=cover','position:sticky'))
