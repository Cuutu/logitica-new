#!/usr/bin/env bash
# Falla si state-sync.ts cambió y no se corrieron tests de integración ML.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ "${ML_INTEGRATION_RAN:-}" == "1" ]]; then
  exit 0
fi

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  exit 0
fi

BASE="${1:-origin/main}"
if ! git rev-parse "$BASE" >/dev/null 2>&1; then
  BASE="HEAD~1"
fi

if git diff --name-only "$BASE"...HEAD 2>/dev/null | grep -q '^src/lib/mercadolibre/state-sync\.ts$'; then
  echo "ERROR: state-sync.ts cambió. Corré integración ML con base de TEST:"
  echo "  INTEGRATION_DATABASE_URL=... npx prisma migrate deploy"
  echo "  npm run test:integration:ml"
  exit 1
fi
