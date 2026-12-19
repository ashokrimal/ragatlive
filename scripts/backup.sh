#!/usr/bin/env bash
set -euo pipefail

DB_URL="${DATABASE_URL_POOLED:-${DATABASE_URL:-}}"
if [ -z "$DB_URL" ]; then
  echo "Set DATABASE_URL or DATABASE_URL_POOLED before running this script." >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$BACKUP_DIR"

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="$BACKUP_DIR/ragatlive-$STAMP.sql.gz"

pg_dump "$DB_URL" --no-owner --no-privileges | gzip > "$FILE"

# Keep the last 14 manual dumps.
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'ragatlive-*.sql.gz' -mtime +14 -delete

echo "Created $FILE"