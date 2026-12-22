#!/usr/bin/env bash
# Starts the built backend on an empty test database. Emails go to e2e/.backend.log, where the tests read codes.
set -euo pipefail
cd "$(dirname "$0")/.."
LOG="$PWD/e2e/.backend.log"
cd "${BACKEND_DIR:-../hvac-backend}"
export APP_ENV=development PORT=4100 APP_SECRET=e2e-only-secret-e2e-only-secret-1234 ALLOWED_ORIGINS=http://localhost:3100 WEB_URL=http://localhost:3100
export SMTP_URL= PAYMENT_GATEWAY=fake STORAGE=local UPLOAD_DIR="$(mktemp -d)" TEST_ACCOUNTS_PASSWORD=test-pass-12345
PG="${E2E_PG:-postgres://hvac:hvac@localhost:5432}"
export DATABASE_URL="$PG/hvac_e2e"
psql "$PG/postgres" -qc 'drop database if exists hvac_e2e with (force)' -c 'create database hvac_e2e'
node dist/db/migrate.js && node dist/db/seed.js && node dist/db/seed-test-accounts.js
exec node dist/main.js > "$LOG" 2>&1
