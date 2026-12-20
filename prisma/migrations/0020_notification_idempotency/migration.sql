BEGIN;

ALTER TABLE "Notification" ADD COLUMN "idempotencyKey" VARCHAR(200);
CREATE UNIQUE INDEX "Notification_idempotencyKey_key"
  ON "Notification"("idempotencyKey");

COMMIT;