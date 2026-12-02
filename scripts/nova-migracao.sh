#!/bin/bash
# Cria uma migração a partir da diferença entre o banco do .env e o schema, e aplica.
# Uso: scripts/nova-migracao.sh nome_da_migracao
# (Alternativa ao "prisma migrate dev" quando ele exige terminal interativo.)
set -euo pipefail
nome="${1:?informe o nome da migração}"
pasta="prisma/migrations/$(date -u +%Y%m%d%H%M%S)_${nome}"
sql="$(npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script 2>/dev/null | grep -v 'Loaded Prisma config')"
if [ -z "$(echo "$sql" | tr -d '[:space:]')" ] || echo "$sql" | grep -q "This is an empty migration"; then
  echo "Sem mudanças no schema."; exit 0
fi
mkdir -p "$pasta"
printf '%s\n' "$sql" > "$pasta/migration.sql"
npx prisma migrate deploy
npx prisma generate
echo "Migração criada em $pasta"
