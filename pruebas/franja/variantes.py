import pathlib
d=pathlib.Path('dist'); h=(d/'index.html').read_text()
J="""<script>addEventListener('load',()=>setTimeout(()=>{const e=document.createElement('div');e.style.cssText='position:absolute;left:0;top:0;width:100%;height:2900px;background:#ff671f;z-index:5';document.body.append(e)},900))</script>"""
for t in ('dia','noche'):
    b=h.replace('<head>',f'<head><script>localStorage.setItem("tudons-tema","{t}")</script>',1); (d/f'v{t[0]}.html').write_text(b); (d/f'n{t[0]}.html').write_text(b.replace('</head>',J+'</head>'))
