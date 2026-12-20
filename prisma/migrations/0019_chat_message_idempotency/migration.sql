BEGIN;

ALTER TABLE "Message" ADD COLUMN "idempotencyKey" TEXT;
CREATE UNIQUE INDEX "Message_idempotencyKey_key"
ON "Message"("idempotencyKey");

COMMIT;
