BEGIN;

ALTER TABLE "Job"
ADD CONSTRAINT "Job_freelance_currency_usd_check"
CHECK ("category" <> 'FREELANCE' OR "currency" = 'USD') NOT VALID;

COMMIT;
