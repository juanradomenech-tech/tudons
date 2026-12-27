#!/bin/bash
# Solo recuentos: no imprime datos de las salidas. Con «lanza», pide antes una consulta a Garmin.
P=project-d28af2be-1169-4fac-bf0; D="https://$P-default-rtdb.europe-west1.firebasedatabase.app"; T=$(gcloud auth print-access-token)
[ "$1" = lanza ] && gcloud scheduler jobs run firebase-schedule-traerGarmin-europe-west1 --location=europe-west1 --project=$P
[ -n "$2" ] && sleep "$2"
U=$(curl -s -H "Authorization: Bearer $T" "$D/servidor/garmin/uid.json" | tr -d '"')
echo "uid de ${#U} letras"; echo -n "estado: "; curl -s -H "Authorization: Bearer $T" "$D/garmin/$U/estado.json"; echo
curl -s -H "Authorization: Bearer $T" "$D/garmin/$U/salidas.json" | python3 -c "
import json,sys,time
d=json.load(sys.stdin) or {}; f=[x for x in d.values() if x['fit']]; i=[x['inicio'] for x in f if x.get('inicio')]
print('salidas',len(d),'con FIT',len(f),'con hora',len(i),*[time.strftime('%d-%m-%Y',time.gmtime(v/1000)) for v in ([min(i),max(i)] if i else [])])"
gcloud functions logs read traerGarmin --project=$P --region=europe-west1 --limit=25 --format='value(level,time_utc,log)' | cut -c1-260
