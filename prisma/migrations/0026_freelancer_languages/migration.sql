ALTER TABLE "FreelancerProfile"
  ADD COLUMN "languages" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]
  CHECK (cardinality("languages") <= 20);
