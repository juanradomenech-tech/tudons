#!/bin/bash
# Se ejecuta en Cloud Shell. Pide las dos claves de WHOOP sin mostrarlas y las guarda en Secret Manager.
set -e
P=project-d28af2be-1169-4fac-bf0
for S in WHOOP_CLIENT_ID WHOOP_CLIENT_SECRET; do
  read -rsp "Pega $S y pulsa Intro (no se verá): " V; echo
  [ -n "$V" ] || { echo "Vacío: no se ha guardado"; exit 1; }
  gcloud secrets describe $S --project $P >/dev/null 2>&1 || gcloud secrets create $S --project $P --replication-policy=automatic --quiet
  printf %s "$V" | gcloud secrets versions add $S --project $P --data-file=- --quiet >/dev/null && echo "$S guardado"; unset V
done
