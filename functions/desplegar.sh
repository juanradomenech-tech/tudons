#!/bin/bash
# Se ejecuta en Cloud Shell (sesión de Juanra). No imprime datos personales ni la clave.
set -e
P=project-d28af2be-1169-4fac-bf0; DB="https://$P-default-rtdb.europe-west1.firebasedatabase.app"
cd "$(dirname "$0")/.."
T=$(gcloud auth print-access-token)
if [ "$(curl -s -H "Authorization: Bearer $T" "$DB/servidor/garmin/uid.json")" = "null" ]; then
  # Mientras solo haya un usuario con móvil, es Juanra. Con más, hay que ponerlo a mano.
  U=$(curl -s -X POST -H "Authorization: Bearer $T" -H "x-goog-user-project: $P" -H 'Content-Type: application/json' -d '{}' "https://identitytoolkit.googleapis.com/v1/projects/$P/accounts:query" | python3 -c "import json,sys; u=json.load(sys.stdin).get('userInfo',[]); print(u[0]['localId'] if len(u)==1 else '')")
  [ -n "$U" ] || { echo "UID: no hay un único usuario"; exit 1; }
  curl -s -o /dev/null -w "uid guardado: %{http_code}\n" -X PUT -H "Authorization: Bearer $T" -d "\"$U\"" "$DB/servidor/garmin/uid.json"
fi
# La cuenta de Juanra no paga nunca. El cobro sigue apagado mientras ajustes/suscripcion/activa no sea true.
U=$(curl -s -H "Authorization: Bearer $T" "$DB/servidor/garmin/uid.json" | tr -d '"')
[ "$U" = null ] || curl -s -f -o /dev/null -w "cuenta sin pago: %{http_code}\n" -X PATCH -H "Authorization: Bearer $T" -d '{"siempre":true}' "$DB/suscripciones/$U.json"
echo "cobro: $(curl -s -H "Authorization: Bearer $T" "$DB/ajustes/suscripcion.json")"
(cd functions && npm install --no-audit --no-fund 2>&1 | tail -1)
# Los permisos van por la API de la base de datos: con `firebase deploy --only database` falla «Failed to get instance details».
curl -s -f -o /dev/null -w "permisos: %{http_code}\n" -X PUT -H "Authorization: Bearer $T" -H 'Content-Type: application/json' --data-binary @database.rules.json "$DB/.settings/rules.json"
firebase deploy --only functions --project "$P" --force --non-interactive
echo DESPLEGADO
