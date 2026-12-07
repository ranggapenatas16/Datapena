#!/usr/bin/env bash
# Menjalankan semua migrasi + uji e2e pada database PostgreSQL kosong.
# Pemakaian: PGHOST=/tmp PGPORT=5544 PGUSER=postgres ./tests/run_tests.sh
set -euo pipefail
cd "$(dirname "$0")/.."
P="psql -v ON_ERROR_STOP=1 -q"
$P -d postgres -c "drop database if exists ibms_test" -c "create database ibms_test"
for f in tests/00_shim_auth.sql migrations/0001_schema.sql migrations/0002_functions.sql \
         migrations/0003_views_rls.sql tests/10_e2e.sql; do
  $P -d ibms_test -f "$f" 2>&1 | grep -E 'PASS|SEMUA|ERROR|ASSERT|CONTEXT|HINT' || true
done
