BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "Payment"
    WHERE "milestoneId" IS NOT NULL AND "status" = 'PENDING'
    GROUP BY "milestoneId"
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot enforce one pending payment per milestone until duplicate pending payments are reconciled';
  END IF;
END $$;

CREATE UNIQUE INDEX "Payment_one_pending_per_milestone_idx"
ON "Payment" ("milestoneId")
WHERE "milestoneId" IS NOT NULL AND "status" = 'PENDING';

COMMIT;
