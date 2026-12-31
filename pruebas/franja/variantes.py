import pathlib,shutil
J="""<script>addEventListener('load',()=>setTimeout(async()=>{const b=await (await fetch('/rodillo.fit')).blob(),d=new DataTransfer();d.items.add(new File([b],'rodillo.fit'));const i=document.querySelector('input[type=file]');i.files=d.files;i.dispatchEvent(new Event('change',{bubbles:true}));setTimeout(()=>document.querySelector('.tarjeta a, a.tarjeta')?.click(),3500)},1800))</script>"""
shutil.copy('pruebas/fit-web/rodillo.fit','dist/rodillo.fit')
for n in ('dist','dist/viejo'):
    f=pathlib.Path(n)/'index.html'; f.write_text(f.read_text().replace('</head>',J+'</head>'))
