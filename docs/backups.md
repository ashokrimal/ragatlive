# Database backups and restore drill

Last reviewed: 2026-12-20

This runbook covers production data for RagatLive. It applies to the
PostgreSQL database that holds requests, donors and alerts.

## Owner

The project owner is responsible for backups and restores. A second
maintainer may be named in `docs/team.md` when one is available.

## Backup schedule

- Managed PostgreSQL automatic daily backups with point-in-time recovery.
- One manual backup before every migration or schema change: `npm run backup`.
- Manual backups are kept for 14 days.

## Backup plan

1. Use a managed PostgreSQL plan with automatic daily backups and
   point-in-time recovery.
2. Keep one manual backup before every migration or schema change:
   `npm run backup`.
3. Store backup files outside the repository. Encrypt them at rest.
4. Do not commit backup files, database dumps or real patient or donor data.

## Manual backup

```bash
DATABASE_URL="postgres://..." npm run backup
```

The script writes a timestamped, gzip-compressed SQL dump to `./backups/`.
It keeps the last 14 manual dumps and removes older ones.

## Restore drill

1. Create a separate, empty test database.
2. Restore the latest backup into that database:
   `gunzip -c backups/ragatlive-*.sql.gz | psql "$TEST_DATABASE_URL"`.
3. Run `npm run typecheck` and `npm test` against the restored database.
4. Record the date, backup file and result in this document or the issue.
5. Or run `bash scripts/restore-drill.sh` with `TEST_DATABASE_URL` and
   `BACKUP_FILE` set.
6. Repeat the drill at least once a month.

## Recorded drills

| Date | Backup file | Result |
| --- | --- | --- |
| Not yet run | — | Pending |

## Retention and deletion

- Live data follows the purge rules in `src/server/db/repositories/retention.ts`.
- Backups follow the provider retention period.
- A restored test database must be deleted after the drill.
- Do not restore deleted personal data into production.

## Checks

- A backup exists for every day.
- A restore into a test database succeeds and is documented with a date.
- The runbook lists the owner and the steps.