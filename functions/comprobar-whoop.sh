#!/bin/bash
# Cloud Shell. Recuentos y errores medios de los datos de WHOOP; nunca enseña datos de nadie.
P=project-d28af2be-1169-4fac-bf0; DB="https://$P-default-rtdb.europe-west1.firebasedatabase.app"
curl -s -H "Authorization: Bearer $(gcloud auth print-access-token)" "$DB/whoop.json" | python3 -c "
import json,sys
for w in (json.load(sys.stdin) or {}).values():
    d=w.get('dias',{}); d=list(d.values()) if isinstance(d,dict) else [x for x in d if x]
    print('estado',w.get('estado',{}).get('error'),'completo',w.get('estado',{}).get('completo'),'v',w.get('estado',{}).get('v'),'dias',len(d),'entrenos',len(w.get('entrenos',{})),'siestas',len(w.get('siestas',{})),'cuerpo','cuerpo' in w)
    for k,c in [('c','esf kj pas med max'),('r','p rep vfc o2 piel'),('s','dur nec deu resp rend cons ef')]: print(k,{x:sum(1 for z in d if x in z.get(k,{})) for x in c.split()})
    n=[z['s'] for z in d if all(x in z.get('s',{}) for x in ('dur','nec','deu','rend')) and z['s']['rend']<100]; n.sort(key=lambda s:s['ini'])
    for t,l in (('todas',n),('ultimas 60',n[-60:]),('primeras 60',n[:60])):
        if l: print(t,len(l),'error medio en puntos: con deuda',round(sum(abs(100*s['dur']/s['nec']-s['rend']) for s in l)/len(l),1),'sin deuda',round(sum(abs(100*s['dur']/max(1,s['nec']-s['deu'])-s['rend']) for s in l)/len(l),1))
"
