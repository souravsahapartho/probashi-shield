#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../backend"
db="${E2E_DB:-/tmp/probashi-e2e.db}"
rm -f "$db"
export DATABASE_URL="sqlite:///$db"
python -m alembic upgrade head
python -m app.cli seed-costs
python -m app.cli import-agencies ../data/bmet/oep-agencies-sample-2026-12-11.csv --sample --expect 40
PS_NEW_PASSWORD=e2e-admin-pass python -m app.cli create-user --name "E2E Admin" --role admin --phone 01999999999
export SIGNUP_PER_HOUR=5000 LOGIN_FAIL_LIMIT=50
exec python -m uvicorn app.main:app --port 8000
