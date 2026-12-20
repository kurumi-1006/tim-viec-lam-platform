ALTER TABLE "Job"
  ADD COLUMN "minExperienceMonths" INTEGER;

ALTER TABLE "Job"
  ADD CONSTRAINT "Job_minExperienceMonths_check"
  CHECK ("minExperienceMonths" IS NULL OR "minExperienceMonths" BETWEEN 0 AND 720);

CREATE INDEX "Job_category_minExperienceMonths_status_idx"
  ON "Job"("category", "minExperienceMonths", "status");
