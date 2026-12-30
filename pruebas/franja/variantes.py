import pathlib
d=pathlib.Path('dist'); h=(d/'index.html').read_text()
N='@media (max-width:640px){.barra{margin-right:25%%}.barra::before{right:-33.34%%;%s}}'
for t in ('dia','noche'):
    for n,c in (('a',''),('n',N%''),('u',N%'top:-90px')):
        (d/f'{n}{t[0]}.html').write_text(h.replace('<head>',f'<head><script>localStorage.setItem("tudons-tema","{t}")</script>',1).replace('</head>',f'<style>{c}</style></head>'))
