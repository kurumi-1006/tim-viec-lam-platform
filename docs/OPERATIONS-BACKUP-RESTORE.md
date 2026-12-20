# Database backup and restore

This runbook is provider-neutral. Keep database credentials in the deployment secret store and store backups in a separate encrypted location with restricted access. The backup contains personal and hiring data.

## Create and verify a backup

Install PostgreSQL client tools matching the server major version, then set `DATABASE_URL` in the shell or CI secret context. Run:

```sh
pnpm db:backup
```

An optional first argument selects the destination directory. The script writes a PostgreSQL custom-format dump and verifies that `pg_restore` can read its catalog. Copy the resulting file to the encrypted backup location and record its checksum and retention date.

## Restore drill

Restore into an isolated, newly created database first. Never point a restore drill at the active production database.

```sh
pg_restore --no-owner --dbname "$RESTORE_DATABASE_URL" ./backups/timvieclam-<timestamp>.dump
```

Run the migration status command and the application's read-only health check against the restored database, then validate representative user, job, application, payment and audit records. Record the restore duration and any missing external object-storage files. Resume any pending notification and account-closure workers only after confirming the isolated environment is not connected to production services.

## Search index query plan

After migration `0010_account_closure_and_job_search` is applied and the database has representative data, compare the `ILIKE` search plan before and after the migration with:

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT "id" FROM "Job"
WHERE "status" = 'OPEN'
  AND ("title" ILIKE '%engineer%' OR "description" ILIKE '%engineer%');
```

Record row counts, planning/execution time, buffers, PostgreSQL version, and whether the trigram GIN indexes are selected. The repository has no configured production database, so production-scale plan timing remains an operator verification step.

## Release order

For production, apply `pnpm db:deploy` once as a release step before routing traffic to new API instances; runtime API containers do not run migrations. `pnpm db:seed` is an explicit development/demo action only. Local Compose has a one-shot `migrate` dependency that completes before API startup; demo seed remains available separately through the `setup` profile.
