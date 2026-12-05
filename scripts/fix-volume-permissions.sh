#!/usr/bin/env bash
# Ajusta la propiedad de los volÃºmenes de la app a uid 1000 (usuario `node`).
#
# Debe ejecutarse ANTES de desplegar la imagen que ejecuta como no-root
# (cambio de seguridad DS-0002). Es NO destructivo: solo cambia el dueÃ±o,
# no borra ni mueve ningÃºn archivo. Es idempotente (seguro correrlo varias veces).
#
# Uso en el VPS:
#   bash scripts/fix-volume-permissions.sh
#   # o con un project name distinto:
#   PROJECT=mi-proyecto bash scripts/fix-volume-permissions.sh
set -euo pipefail

PROJECT="${PROJECT:-plataforma-gestion-empresarial}"

volumes=(
  "${PROJECT}_runtime_data"
  "${PROJECT}_scans_data"
  "${PROJECT}_uploads_data"
  "${PROJECT}_soportes_data"
)

for vol in "${volumes[@]}"; do
  echo "chown 1000:1000 en ${vol} ..."
  docker run --rm -v "${vol}:/data" alpine chown -R 1000:1000 /data
done

echo "Listo. Propiedad de los volÃºmenes migrada a uid 1000 (node)."
