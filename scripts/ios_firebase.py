"""Prepara el proyecto de iPhone con la configuración de Firebase. Uso: GOOGLE_PLIST=<contenido> python3 scripts/ios_firebase.py
El archivo no se guarda en este repositorio, que es público: llega desde quien compila."""
import os, plistlib, pathlib
raiz = pathlib.Path(__file__).parent.parent / 'ios/App'; dato = os.environ['GOOGLE_PLIST'].strip().encode(); g = plistlib.loads(dato)
assert g['BUNDLE_ID'] == 'com.juanradomenech.tudons', 'El archivo es de otra app'
for k in ('CLIENT_ID', 'REVERSED_CLIENT_ID', 'GOOGLE_APP_ID'): assert g.get(k), f'Falta {k}'
(raiz / 'App/GoogleService-Info.plist').write_bytes(dato)
# Vuelta del acceso con Google y del control antirrobots del SMS
i = raiz / 'App/Info.plist'; p = plistlib.loads(i.read_bytes()); esquemas = p['CFBundleURLTypes'][0]['CFBundleURLSchemes']
for e in (g['REVERSED_CLIENT_ID'], 'app-' + g['GOOGLE_APP_ID'].replace(':', '-')):
    if e not in esquemas: esquemas.append(e)
i.write_bytes(plistlib.dumps(p, sort_keys=False))
x = raiz / 'App.xcodeproj/project.pbxproj'; s = x.read_text()
if 'GoogleService-Info' not in s:
    def tras(ancla, nuevo):
        global s; assert s.count(ancla) == 1, ancla; s = s.replace(ancla, ancla + nuevo)
    tras('/* Begin PBXBuildFile section */\n', '\t\tAA00000000000000000000A1 /* GoogleService-Info.plist in Resources */ = {isa = PBXBuildFile; fileRef = AA00000000000000000000A2 /* GoogleService-Info.plist */; };\n')
    tras('/* Begin PBXFileReference section */\n', '\t\tAA00000000000000000000A2 /* GoogleService-Info.plist */ = {isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = "GoogleService-Info.plist"; sourceTree = "<group>"; };\n')
    tras('504EC3131FED79650016851F /* Info.plist */,\n', '\t\t\t\tAA00000000000000000000A2 /* GoogleService-Info.plist */,\n')
    tras('2FAD9763203C412B000D30F8 /* config.xml in Resources */,\n', '\t\t\t\tAA00000000000000000000A1 /* GoogleService-Info.plist in Resources */,\n')
    x.write_text(s)
print('Firebase preparado')
