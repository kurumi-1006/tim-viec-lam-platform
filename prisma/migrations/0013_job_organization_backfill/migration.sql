BEGIN;

UPDATE "Job" AS job
SET "organizationId" = client."organizationId"
FROM "ClientProfile" AS client
WHERE job."clientProfileId" = client."id"
  AND job."organizationId" IS NULL
  AND client."organizationId" IS NOT NULL;

COMMIT;
