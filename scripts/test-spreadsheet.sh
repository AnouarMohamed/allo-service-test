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

if [[ "$1" == unit ]]; then
  image=allo-service-spreadsheet-tests
  docker build -q -t "$image" -f Allo-Service-backend/Dockerfile Allo-Service-backend
  docker run --rm --entrypoint sh \
    -e APP_ENV=testing \
    -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
    "$image" -c 'sh tests/run-spreadsheet-unit.sh'
  exit
fi

# A unique Compose project gives this run its own disposable PostgreSQL database.
project="allo_sheet_${UID}_${BASHPID}"
export APP_PORT="${APP_PORT:-3200}"
export DB_URL=
export DB_SSLMODE=prefer
cleanup() { docker compose -p "$project" down -v; }
trap cleanup EXIT

if [[ "$1" == integration ]]; then
  docker compose -p "$project" up --build -d --wait backend
  docker compose -p "$project" exec -T -e APP_ENV=testing backend \
    ./vendor/bin/phpunit --filter=PrestataireSpreadsheetIntegrationTest --testdox
  exit
fi

docker compose -p "$project" up --build -d --wait frontend
docker compose -p "$project" exec -T backend php artisan db:seed --class=CategorySeeder --force
(
  cd Allo-Service-frontend
  npm ci
  npx playwright install chromium
  E2E_BASE_URL="http://localhost:${APP_PORT}" npm run test:e2e
)
