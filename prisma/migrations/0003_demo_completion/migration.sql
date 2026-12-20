CREATE TYPE "AccountStatus" AS ENUM ('ACTIVE', 'CLOSING', 'CLOSED');
CREATE TYPE "ProposalOfferStatus" AS ENUM ('ACTIVE', 'ACCEPTED', 'SUPERSEDED');
CREATE TYPE "ContractCancellationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

ALTER TABLE "User"
  ADD COLUMN "accountStatus" "AccountStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "closedAt" TIMESTAMP(3);

ALTER TABLE "Job" ALTER COLUMN "status" SET DEFAULT 'DRAFT';

ALTER TABLE "Proposal" ADD COLUMN "offerVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "AiAnalysis" ADD COLUMN "originalResult" JSONB;
ALTER TABLE "TimeEntry" ADD COLUMN "endedAt" TIMESTAMP(3);

CREATE TABLE "PortfolioItem" (
  "id" UUID NOT NULL,
  "profileId" UUID NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "description" VARCHAR(2000) NOT NULL,
  "url" VARCHAR(2048) NOT NULL,
  "skills" TEXT[] NOT NULL,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PortfolioItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PortfolioItem_profileId_sortOrder_idx" ON "PortfolioItem"("profileId", "sortOrder");
ALTER TABLE "PortfolioItem" ADD CONSTRAINT "PortfolioItem_profileId_fkey"
  FOREIGN KEY ("profileId") REFERENCES "FreelancerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ProposalOffer" (
  "id" UUID NOT NULL,
  "proposalId" UUID NOT NULL,
  "version" INTEGER NOT NULL,
  "senderUserId" UUID NOT NULL,
  "amount" DECIMAL(10,2) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "message" VARCHAR(1000) NOT NULL,
  "status" "ProposalOfferStatus" NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProposalOffer_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ProposalOffer_proposalId_version_key" ON "ProposalOffer"("proposalId", "version");
CREATE INDEX "ProposalOffer_proposalId_status_version_idx" ON "ProposalOffer"("proposalId", "status", "version");
ALTER TABLE "ProposalOffer" ADD CONSTRAINT "ProposalOffer_proposalId_fkey"
  FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProposalOffer" ADD CONSTRAINT "ProposalOffer_senderUserId_fkey"
  FOREIGN KEY ("senderUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ContractCancellationRequest" (
  "id" UUID NOT NULL,
  "contractId" UUID NOT NULL,
  "requesterUserId" UUID NOT NULL,
  "status" "ContractCancellationStatus" NOT NULL DEFAULT 'PENDING',
  "reason" VARCHAR(1000) NOT NULL,
  "respondedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContractCancellationRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ContractCancellationRequest_contractId_status_createdAt_idx"
  ON "ContractCancellationRequest"("contractId", "status", "createdAt");
ALTER TABLE "ContractCancellationRequest" ADD CONSTRAINT "ContractCancellationRequest_contractId_fkey"
  FOREIGN KEY ("contractId") REFERENCES "Contract"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ContractCancellationRequest" ADD CONSTRAINT "ContractCancellationRequest_requesterUserId_fkey"
  FOREIGN KEY ("requesterUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AiConsent" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "version" VARCHAR(40) NOT NULL,
  "consentedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" TIMESTAMP(3),
  CONSTRAINT "AiConsent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AiConsent_userId_key" ON "AiConsent"("userId");
ALTER TABLE "AiConsent" ADD CONSTRAINT "AiConsent_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "AiDailyUsage" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "usageDate" DATE NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AiDailyUsage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AiDailyUsage_userId_usageDate_key" ON "AiDailyUsage"("userId", "usageDate");
ALTER TABLE "AiDailyUsage" ADD CONSTRAINT "AiDailyUsage_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "TimeEntry" ADD CONSTRAINT "TimeEntry_minutes_positive_check" CHECK ("minutes" > 0);
CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "TimeEntry" ADD CONSTRAINT "TimeEntry_no_overlapping_entries"
  EXCLUDE USING gist (
    "contractId" WITH =,
    tsrange("startedAt", COALESCE("endedAt", "startedAt" + ("minutes" * INTERVAL '1 minute'))) WITH &&
  ) WHERE ("status" IN ('SUBMITTED', 'APPROVED', 'PAID'));
CREATE UNIQUE INDEX "ContractCancellationRequest_one_pending_per_contract"
  ON "ContractCancellationRequest"("contractId") WHERE "status" = 'PENDING';
