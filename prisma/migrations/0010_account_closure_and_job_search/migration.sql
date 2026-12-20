CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TYPE "AccountClosureStatus" AS ENUM (
  'PENDING',
  'PROCESSING',
  'FAILED',
  'COMPLETED'
);

CREATE TABLE "AccountClosureRequest" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "status" "AccountClosureStatus" NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lockedAt" TIMESTAMPTZ(3),
  "lastError" TEXT,
  "requestedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AccountClosureRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AccountClosureRequest_attempts_check" CHECK ("attempts" >= 0)
);

CREATE UNIQUE INDEX "AccountClosureRequest_userId_key" ON "AccountClosureRequest"("userId");
CREATE INDEX "AccountClosureRequest_status_nextAttemptAt_idx" ON "AccountClosureRequest"("status", "nextAttemptAt");
CREATE INDEX "AccountClosureRequest_status_lockedAt_idx" ON "AccountClosureRequest"("status", "lockedAt");
ALTER TABLE "AccountClosureRequest"
  ADD CONSTRAINT "AccountClosureRequest_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "Job_title_trgm_idx" ON "Job" USING GIN ("title" gin_trgm_ops);
CREATE INDEX "Job_description_trgm_idx" ON "Job" USING GIN ("description" gin_trgm_ops);
CREATE INDEX "Job_location_trgm_idx" ON "Job" USING GIN ("location" gin_trgm_ops);
