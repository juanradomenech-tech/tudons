"""Busca en Safari del simulador las claves de «tintado» y «modo oscuro adaptativo». Uso: ajustes.py UDID lista|0|1|2"""
import sys,subprocess,re,glob,plistlib,os
D,q=sys.argv[1:3]; run=lambda *a:subprocess.run(a,capture_output=True,text=True,errors='ignore').stdout
raiz=run('xcrun','simctl','getenv',D,'SIMULATOR_ROOT').strip()
C=run('xcrun','simctl','get_app_container',D,'com.apple.mobilesafari','data').strip()
if q=='lista':
    print('raiz',raiz,'\ncont',C)
    for b in glob.glob(raiz+'/System/Library/PreferenceBundles/*afari*')+glob.glob(raiz+'/System/Library/PrivateFrameworks/*Safari*')+glob.glob(raiz+'/Applications/MobileSafari.app'):
        for r,_,fs in os.walk(b):
            for f in fs:
                p=os.path.join(r,f)
                try: d=open(p,'rb').read()
                except Exception: continue
                if f.endswith(('.plist','.strings','.loctable')):
                    try: x=repr(plistlib.loads(d))
                    except Exception: continue
                    for m in re.findall(r".{0,120}(?:[Tt]int|TINT|Adaptive|ADAPTIVE).{0,160}",x)[:(40 if '/es' in r or f.endswith('.plist') else 0)]: print(os.path.basename(b),f,m[:280])
                elif b'\xca\xfe\xba\xbe'==d[:4] or b'\xcf\xfa\xed\xfe'==d[:4]:
                    v=sorted({m.decode() for m in re.findall(rb"[A-Za-z][A-Za-z0-9]{8,90}",d) if re.search(rb"(?i)tint(ed|ing)?.*(enab|allow|website|statusbar)|(allow|website|enab|show).*tint|adaptivedark|darkmodeadapt",m)})
                    if v: print('BIN',p.replace(raiz,''),v[:80])
else:
    cl={'1':{'EnableWebsiteTinting':False},'2':{'EnableWebsiteTinting':True}}.get(q,{})
    print(q,cl)
for p in ({C+'/Library/Preferences/com.apple.mobilesafari.plist'} if C else set()):
    print('PREFS',run('plutil','-p',p)[:3000])
