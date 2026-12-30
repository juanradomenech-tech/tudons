import pathlib
d=pathlib.Path('dist'); h=(d/'index.html').read_text()
G='background:color-mix(in srgb,var(--papel) 78%,transparent)!important;-webkit-backdrop-filter:blur(14px)!important;backdrop-filter:blur(14px)!important;'
SIN='.barra::before,.barra::after{display:none!important}'
V={
 'a':'', # la publicada
 'b':'.barra::before,.barra::after{-webkit-mask:none!important;mask:none!important}', # sin máscara
 'c':SIN+'.barra{position:fixed!important;top:-70px!important;left:0;padding-top:70px!important;width:75%;margin:0!important}.barra+*{padding-top:60px}#g{position:fixed;left:0;width:80%;top:-70px;height:160px;z-index:19;'+G+'}', # capa fija estrecha que empieza por encima
 'd':SIN+'#g{position:absolute;left:0;right:0;top:0;height:170px;z-index:19;'+G+'pointer-events:none}', # capa del documento que sigue al desplazamiento con JS
 'e':SIN+'@keyframes baja{to{transform:translateY(calc(var(--alto)*1px))}}#g{position:absolute;left:0;right:0;top:-70px;height:170px;z-index:19;'+G+'pointer-events:none;animation:baja linear both;animation-timeline:scroll(root)}', # igual, con la animación de desplazamiento de CSS
 'f':'.barra::before,.barra::after{top:0!important;-webkit-mask:linear-gradient(transparent,#000 22px,#000 calc(100% - 44px),transparent)!important;mask:linear-gradient(transparent,#000 22px,#000 calc(100% - 44px),transparent)!important}', # solo suaviza el corte
 'g':SIN+'#g{position:sticky;top:-70px;height:170px;margin-bottom:-170px;width:80%;z-index:19;'+G+'pointer-events:none}', # pegajosa propia
 'h':'html,#root{overflow-x:visible!important}', # sin el recorte lateral
}
J="""<script>addEventListener('load',()=>setTimeout(()=>{const g=document.createElement('div');g.id='g';const v='%s';if('cdeg'.includes(v)){(v==='g'?document.getElementById('root'):document.body).prepend(g);if(v==='d'){const m=()=>{g.style.transform=`translateY(${scrollY-70}px)`};addEventListener('scroll',m,{passive:true});m()}if(v==='e'){const m=()=>document.documentElement.style.setProperty('--alto',document.documentElement.scrollHeight-innerHeight);m();setTimeout(m,1500)}}},900))</script>"""
for n,c in V.items():
    for t in ('dia','noche'):
        (d/f'{n}{t[0]}.html').write_text(h.replace('<head>',f'<head><script>localStorage.setItem("tudons-tema","{t}")</script>',1).replace('</head>',f'<style>{c}</style>{J%n}</head>'))
