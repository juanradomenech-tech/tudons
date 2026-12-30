import pathlib
d=pathlib.Path('dist'); h=(d/'index.html').read_text()
for t in ('dia','noche'): (d/f'v{t[0]}.html').write_text(h.replace('<head>',f'<head><script>localStorage.setItem("tudons-tema","{t}")</script>',1))
