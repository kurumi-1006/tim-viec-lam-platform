BEGIN;

-- Keep updatedAt insertable through SQL/import jobs as well as Prisma Client.
ALTER TABLE "User" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "FreelancerProfile" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "ClientProfile" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "PortfolioItem" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Job" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "HiringApplication" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Interview" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Proposal" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Contract" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Milestone" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Payment" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Report" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "TimeEntry" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Wallet" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "NotificationOutbox" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "AiDailyUsage" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "LearningRoadmap" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "AiInterviewSession" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;

-- Keep financial and contract history from disappearing through hard deletes.
ALTER TABLE "Wallet" DROP CONSTRAINT "Wallet_userId_fkey";
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
ALTER TABLE "Payment" DROP CONSTRAINT "Payment_userId_fkey";
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
ALTER TABLE "LedgerTransaction" DROP CONSTRAINT "LedgerTransaction_walletId_fkey";
ALTER TABLE "LedgerTransaction" ADD CONSTRAINT "LedgerTransaction_walletId_fkey"
  FOREIGN KEY ("walletId") REFERENCES "Wallet"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
ALTER TABLE "Milestone" DROP CONSTRAINT "Milestone_contractId_fkey";
ALTER TABLE "Milestone" ADD CONSTRAINT "Milestone_contractId_fkey"
  FOREIGN KEY ("contractId") REFERENCES "Contract"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
ALTER TABLE "TimeEntry" DROP CONSTRAINT "TimeEntry_contractId_fkey";
ALTER TABLE "TimeEntry" ADD CONSTRAINT "TimeEntry_contractId_fkey"
  FOREIGN KEY ("contractId") REFERENCES "Contract"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
ALTER TABLE "Conversation" DROP CONSTRAINT "Conversation_contractId_fkey";
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_contractId_fkey"
  FOREIGN KEY ("contractId") REFERENCES "Contract"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;

-- Match the actual paginated dashboard and detail queries in the application.
CREATE INDEX "Job_status_category_createdAt_idx"
  ON "Job"("status", "category", "createdAt");
CREATE INDEX "Job_clientProfileId_createdAt_idx"
  ON "Job"("clientProfileId", "createdAt");
CREATE INDEX "JobSkill_skillId_jobId_idx"
  ON "JobSkill"("skillId", "jobId");
CREATE INDEX "HiringApplication_applicantUserId_createdAt_idx"
  ON "HiringApplication"("applicantUserId", "createdAt");
CREATE INDEX "HiringApplication_jobId_createdAt_idx"
  ON "HiringApplication"("jobId", "createdAt");
CREATE INDEX "Interview_interviewerUserId_startsAt_idx"
  ON "Interview"("interviewerUserId", "startsAt");
CREATE INDEX "Proposal_jobId_createdAt_idx"
  ON "Proposal"("jobId", "createdAt");
CREATE INDEX "Proposal_freelancerProfileId_createdAt_idx"
  ON "Proposal"("freelancerProfileId", "createdAt");
CREATE INDEX "Contract_clientProfileId_createdAt_idx"
  ON "Contract"("clientProfileId", "createdAt");
CREATE INDEX "Contract_freelancerProfileId_createdAt_idx"
  ON "Contract"("freelancerProfileId", "createdAt");
CREATE INDEX "Milestone_contractId_status_idx"
  ON "Milestone"("contractId", "status");
CREATE INDEX "Conversation_clientUserId_createdAt_idx"
  ON "Conversation"("clientUserId", "createdAt");
CREATE INDEX "Conversation_freelancerUserId_createdAt_idx"
  ON "Conversation"("freelancerUserId", "createdAt");
CREATE INDEX "Review_subjectUserId_createdAt_idx"
  ON "Review"("subjectUserId", "createdAt");

-- Database-level invariants. NOT VALID avoids an immediate blocking scan;
-- VALIDATE keeps historical rows under the same rules before the migration ends.
ALTER TABLE "Job" ADD CONSTRAINT "Job_budget_range_check"
  CHECK (
    ("budgetMin" IS NULL OR "budgetMin" >= 0) AND
    ("budgetMax" IS NULL OR "budgetMax" >= 0) AND
    ("budgetMin" IS NULL OR "budgetMax" IS NULL OR "budgetMin" <= "budgetMax")
  ) NOT VALID;
ALTER TABLE "Job" ADD CONSTRAINT "Job_salary_range_check"
  CHECK (
    ("salaryMin" IS NULL OR "salaryMin" >= 0) AND
    ("salaryMax" IS NULL OR "salaryMax" >= 0) AND
    ("salaryMin" IS NULL OR "salaryMax" IS NULL OR "salaryMin" <= "salaryMax")
  ) NOT VALID;
ALTER TABLE "Proposal" ADD CONSTRAINT "Proposal_bidAmount_positive_check"
  CHECK ("bidAmount" > 0) NOT VALID;
ALTER TABLE "ProposalOffer" ADD CONSTRAINT "ProposalOffer_amount_positive_check"
  CHECK ("amount" > 0) NOT VALID;
ALTER TABLE "Milestone" ADD CONSTRAINT "Milestone_amount_positive_check"
  CHECK ("amount" > 0) NOT VALID;
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_balance_nonnegative_check"
  CHECK ("balance" >= 0) NOT VALID;
ALTER TABLE "LedgerTransaction" ADD CONSTRAINT "LedgerTransaction_amount_nonzero_check"
  CHECK ("amount" <> 0) NOT VALID;
ALTER TABLE "TimeEntry" ADD CONSTRAINT "TimeEntry_duration_positive_check"
  CHECK ("minutes" > 0 AND ("endedAt" IS NULL OR "endedAt" > "startedAt")) NOT VALID;
ALTER TABLE "Review" ADD CONSTRAINT "Review_rating_range_check"
  CHECK ("rating" BETWEEN 1 AND 5) NOT VALID;

ALTER TABLE "Message" ADD CONSTRAINT "Message_senderId_fkey"
  FOREIGN KEY ("senderId") REFERENCES "User"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;

ALTER TABLE "Job" VALIDATE CONSTRAINT "Job_budget_range_check";
ALTER TABLE "Job" VALIDATE CONSTRAINT "Job_salary_range_check";
ALTER TABLE "Proposal" VALIDATE CONSTRAINT "Proposal_bidAmount_positive_check";
ALTER TABLE "ProposalOffer" VALIDATE CONSTRAINT "ProposalOffer_amount_positive_check";
ALTER TABLE "Milestone" VALIDATE CONSTRAINT "Milestone_amount_positive_check";
ALTER TABLE "Wallet" VALIDATE CONSTRAINT "Wallet_balance_nonnegative_check";
ALTER TABLE "LedgerTransaction" VALIDATE CONSTRAINT "LedgerTransaction_amount_nonzero_check";
ALTER TABLE "TimeEntry" VALIDATE CONSTRAINT "TimeEntry_duration_positive_check";
ALTER TABLE "Review" VALIDATE CONSTRAINT "Review_rating_range_check";
ALTER TABLE "Message" VALIDATE CONSTRAINT "Message_senderId_fkey";
ALTER TABLE "Wallet" VALIDATE CONSTRAINT "Wallet_userId_fkey";
ALTER TABLE "Payment" VALIDATE CONSTRAINT "Payment_userId_fkey";
ALTER TABLE "LedgerTransaction" VALIDATE CONSTRAINT "LedgerTransaction_walletId_fkey";
ALTER TABLE "Milestone" VALIDATE CONSTRAINT "Milestone_contractId_fkey";
ALTER TABLE "TimeEntry" VALIDATE CONSTRAINT "TimeEntry_contractId_fkey";
ALTER TABLE "Conversation" VALIDATE CONSTRAINT "Conversation_contractId_fkey";

COMMIT;
