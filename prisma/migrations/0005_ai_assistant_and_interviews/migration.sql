ALTER TYPE "AiTaskType" ADD VALUE 'AI_ASSISTANT';
ALTER TYPE "AiTaskType" ADD VALUE 'JD_DRAFT';
ALTER TYPE "AiTaskType" ADD VALUE 'MOCK_INTERVIEW';
CREATE TYPE "AiInterviewStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED');

CREATE TABLE "AiInterviewSession" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "targetRole" TEXT NOT NULL,
  "questions" JSONB NOT NULL,
  "answers" JSONB NOT NULL DEFAULT '[]',
  "feedback" JSONB,
  "status" "AiInterviewStatus" NOT NULL DEFAULT 'IN_PROGRESS',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiInterviewSession_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AiInterviewSession_userId_status_createdAt_idx" ON "AiInterviewSession"("userId", "status", "createdAt");
ALTER TABLE "AiInterviewSession" ADD CONSTRAINT "AiInterviewSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
