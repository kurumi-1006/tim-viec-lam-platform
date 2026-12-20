BEGIN;

ALTER TABLE "Job"
ADD CONSTRAINT "Job_category_fields_check"
CHECK (
  (
    "category" = 'FREELANCE'
    AND "employmentType" IS NULL
    AND "salaryMin" IS NULL
    AND "salaryMax" IS NULL
  )
  OR (
    "category" = 'EMPLOYMENT'
    AND "employmentType" IS NOT NULL
    AND "budgetMin" IS NULL
    AND "budgetMax" IS NULL
  )
) NOT VALID;

COMMIT;
