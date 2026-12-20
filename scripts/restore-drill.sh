#!/usr/bin/env bash
set -euo pipefail

# Restore drill helper. Never point TEST_DATABASE_URL at production.
# Usage: BACKUP_FILE=backups/ragatlive-*.sql.gz TEST_DATABASE_URL=postgres://... \
#        bash scripts/restore-drill.sh

if [ -z "${TEST_DATABASE_URL:-}" ]; then
  echo "Set TEST_DATABASE_URL to an empty test database." >&2
  exit 1
fi

BACKUP_FILE="${BACKUP_FILE:-}"
if [ -z "$BACKUP_FILE" ]; then
  BACKUP_FILE="$(ls -t backups/ragatlive-*.sql.gz 2>/dev/null | head -n 1 || true)"
fi
if [ -z "$BACKUP_FILE" ] || [ ! -f "$BACKUP_FILE" ]; then
  echo "No backup file found. Set BACKUP_FILE=..." >&2
  exit 1
fi

echo "Restoring $BACKUP_FILE into test database..."
gunzip -c "$BACKUP_FILE" | psql "$TEST_DATABASE_URL"

echo "Running checks..."
npm run typecheck
TEST_DATABASE_URL="$TEST_DATABASE_URL" npm test

echo "Restore drill finished. Delete the test database now."
