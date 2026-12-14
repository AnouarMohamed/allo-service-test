#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

case "${1:-}" in
  unit|integration|functional) ;;
  *)
    echo "Usage: ./scripts/test-spreadsheet.sh {unit|integration|functional}" >&2
    exit 2
    ;;
esac

python3 scripts/verify-spreadsheet-coverage.py

if [[ "$1" == unit || "$1" == integration ]]; then
  image=allo-service-spreadsheet-tests
  docker build -q -t "$image" -f Allo-Service-backend/Dockerfile Allo-Service-backend
  if [[ "$1" == unit ]]; then
    command='touch .env && php artisan test --filter=PrestataireSpreadsheetUnitTest --compact'
  else
    command='touch .env && php artisan test --filter=PrestataireSpreadsheetIntegrationTest --compact'
  fi
  docker run --rm --entrypoint sh \
    -e APP_ENV=testing \
    -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
    "$image" -c "$command"
  exit
fi

# A unique Compose project gives this run its own disposable MySQL database.
project="allo_sheet_${UID}_${BASHPID}"
export APP_PORT="${APP_PORT:-3200}"
cleanup() { docker compose -p "$project" down -v; }
trap cleanup EXIT

docker compose -p "$project" up --build -d frontend
docker compose -p "$project" exec -T backend php artisan db:seed --class=CategorySeeder --force
(
  cd Allo-Service-frontend
  npm ci
  npx playwright install chromium
  E2E_BASE_URL="http://localhost:${APP_PORT}" npm run test:e2e
)
